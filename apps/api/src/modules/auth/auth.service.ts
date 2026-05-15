import {
    Injectable,
    UnauthorizedException,
    ConflictException,
    BadRequestException,
    NotFoundException,
    Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { SmsService } from '../../common/sms/sms.service';
import {
    SignupDto,
    LoginDto,
    VerifyPhoneDto,
    VerifyLoginOtpDto,
    ForgotPasswordDto,
    ResetPasswordDto,
    RefreshTokenDto,
    ResendOtpDto,
} from './dto';
import { JwtPayload } from '../../common/guards/jwt-auth.guard';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private prisma: PrismaService,
        private jwtService: JwtService,
        private configService: ConfigService,
        private redisService: RedisService,
        private smsService: SmsService,
    ) { }

    // ==========================================
    // SIGNUP — No OTP, returns tokens immediately
    // ==========================================
    async signup(dto: SignupDto) {
        // Check if email already exists
        const existingEmail = await this.prisma.user.findUnique({
            where: { email: dto.email.toLowerCase() },
        });
        if (existingEmail) {
            throw new ConflictException('Email already registered');
        }

        // Check if phone already exists
        const existingPhone = await this.prisma.user.findUnique({
            where: { phone: dto.phone },
        });
        if (existingPhone) {
            throw new ConflictException('Phone number already registered');
        }

        // Hash password
        const passwordHash = await bcrypt.hash(dto.password, 12);

        // Create user
        const user = await this.prisma.user.create({
            data: {
                email: dto.email.toLowerCase(),
                phone: dto.phone,
                passwordHash,
                fullName: dto.fullName,
            },
            select: {
                id: true,
                email: true,
                phone: true,
                fullName: true,
                role: true,
                isPhoneVerified: true,
                createdAt: true,
            },
        });

        // Create default notification settings
        await this.prisma.notificationSettings.create({
            data: { userId: user.id },
        });

        // Generate tokens immediately — NO OTP during signup
        const tokens = await this.generateTokens(user.id, user.email, user.role);

        return {
            user,
            ...tokens,
            message: 'Account created successfully.',
        };
    }

    // ==========================================
    // LOGIN — Verify credentials, then send OTP
    // ==========================================
   async login(dto: LoginDto) {

    const user = await this.prisma.user.findFirst({
        where: {
            OR: [
                { email: dto.emailOrPhone.toLowerCase() },
                { phone: dto.emailOrPhone },
            ],
        },
    });

    if (!user) {
        throw new UnauthorizedException(
            'Invalid email/phone or password',
        );
    }

    const isPasswordValid = await bcrypt.compare(
        dto.password,
        user.passwordHash,
    );

    if (!isPasswordValid) {
        throw new UnauthorizedException(
            'Invalid email/phone or password',
        );
    }

    if (user.isPhoneVerified) {

        const tokens = await this.generateTokens(
            user.id,
            user.email,
            user.role,
        );

        return {
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            user: {
                id: user.id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone,
                role: user.role,
                isPhoneVerified: user.isPhoneVerified,
            },
        };
    }

    const smsSent = await this.generateAndSendOtp(
        user.id,
        user.phone,
    );

    const maskedPhone = this.maskPhone(user.phone);

    return {
        requiresOtp: true,
        userId: user.id,
        phone: maskedPhone,
        smsSent,
        message: smsSent
            ? `A verification code has been sent to ${maskedPhone}`
            : `Verification code generated for ${maskedPhone}. Check server logs if SMS was not received.`,
    };
}

    // ==========================================
    // VERIFY LOGIN OTP — Completes the login flow
    // ==========================================
    async verifyLoginOtp(dto: VerifyLoginOtpDto) {
        const { userId, code } = dto;

        // Verify user exists
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            throw new BadRequestException('Invalid verification request');
        }

        // Check attempt limit
        const attempts = await this.redisService.getOtpAttempts(userId);
        const maxAttempts = this.configService.get<number>('OTP_MAX_ATTEMPTS', 5);

        if (attempts >= maxAttempts) {
            throw new BadRequestException(
                'Too many failed attempts. Please request a new code.',
            );
        }

        // Get stored OTP from Redis
        const storedOtp = await this.redisService.getOtp(userId);
        if (!storedOtp) {
            throw new BadRequestException('Verification code expired. Please request a new one.');
        }

        // Verify OTP
        if (storedOtp !== code) {
            await this.redisService.incrementOtpAttempts(userId);
            const remaining = maxAttempts - attempts - 1;
            throw new BadRequestException(
                `Invalid verification code. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
            );
        }

        // OTP valid — clean up Redis
        await this.redisService.deleteOtp(userId);
        await this.redisService.resetOtpAttempts(userId);

        // Mark phone as verified
        await this.prisma.user.update({
            where: { id: userId },
            data: { isPhoneVerified: true },
        });

        // Generate tokens — login is now complete
        const tokens = await this.generateTokens(user.id, user.email, user.role);

        return {
            user: {
                id: user.id,
                email: user.email,
                phone: user.phone,
                fullName: user.fullName,
                role: user.role,
                isPhoneVerified: true,
            },
            ...tokens,
            message: 'Login successful',
        };
    }

    // ==========================================
    // VERIFY PHONE — For already authenticated users
    // ==========================================
    async verifyPhone(dto: VerifyPhoneDto, userId: string) {
        // Check attempt limit
        const attempts = await this.redisService.getOtpAttempts(userId);
        const maxAttempts = this.configService.get<number>('OTP_MAX_ATTEMPTS', 5);

        if (attempts >= maxAttempts) {
            throw new BadRequestException(
                'Too many failed attempts. Please request a new code.',
            );
        }

        // Get stored OTP from Redis
        const storedOtp = await this.redisService.getOtp(userId);
        if (!storedOtp) {
            throw new BadRequestException('Verification code expired. Please request a new one.');
        }

        // Verify OTP
        if (storedOtp !== dto.code) {
            await this.redisService.incrementOtpAttempts(userId);
            throw new BadRequestException('Invalid verification code');
        }

        // Update user phone verification status
        await this.prisma.user.update({
            where: { id: userId },
            data: { isPhoneVerified: true },
        });

        // Clean up Redis
        await this.redisService.deleteOtp(userId);
        await this.redisService.resetOtpAttempts(userId);

        return { message: 'Phone verified successfully' };
    }

    // ==========================================
    // RESEND OTP — With 30s cooldown and SMS delivery
    // ==========================================
    async resendOtp(dto: ResendOtpDto) {
        const user = await this.prisma.user.findFirst({
            where: {
                OR: [{ email: dto.emailOrPhone }, { phone: dto.emailOrPhone }],
            },
        });

        if (!user) {
            throw new NotFoundException('No account found with that email or phone number');
        }

        // Check cooldown
        const isInCooldown = await this.redisService.isInResendCooldown(user.id);
        if (isInCooldown) {
            const ttl = await this.redisService.getCooldownTtl(user.id);
            throw new BadRequestException(
                `Please wait ${ttl} seconds before requesting a new code`,
            );
        }

        // Generate and send OTP via SMS
        const smsSent = await this.generateAndSendOtp(user.id, user.phone);

        const maskedPhone = this.maskPhone(user.phone);

        return {
            message: smsSent
                ? `Verification code sent to ${maskedPhone}`
                : `Verification code generated. Check server logs if SMS was not received.`,
            smsSent,
            cooldownSeconds: this.configService.get<number>('OTP_RESEND_COOLDOWN_SECONDS', 30),
        };
    }

    // ==========================================
    // FORGOT PASSWORD
    // ==========================================
    async forgotPassword(dto: ForgotPasswordDto) {
        const user = await this.prisma.user.findUnique({
            where: { email: dto.email.toLowerCase() },
        });

        // Always return success to prevent email enumeration
        if (!user) {
            return { message: 'If an account exists, a password reset link has been sent' };
        }

        // Generate reset token
        const resetToken = uuidv4();
        const expirationMinutes = this.configService.get<number>(
            'PASSWORD_RESET_EXPIRATION_MINUTES',
            30,
        );

        // Store reset token
        await this.prisma.passwordResetToken.create({
            data: {
                userId: user.id,
                token: resetToken,
                expiresAt: new Date(Date.now() + expirationMinutes * 60 * 1000),
            },
        });

        // In production, send email with reset link
        const frontendUrl = this.configService.get('FRONTEND_URL');
        const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;
        this.logger.log(`Password reset link: ${resetLink}`);

        return {
            message: 'If an account exists, a password reset link has been sent',
            // Only include token in development for testing
            ...(process.env.NODE_ENV !== 'production' && { resetToken }),
        };
    }

    // ==========================================
    // RESET PASSWORD
    // ==========================================
    async resetPassword(dto: ResetPasswordDto) {
        // Find valid reset token
        const resetToken = await this.prisma.passwordResetToken.findFirst({
            where: {
                token: dto.token,
                usedAt: null,
                expiresAt: { gt: new Date() },
            },
            include: { user: true },
        });

        if (!resetToken) {
            throw new BadRequestException('Invalid or expired reset link. Please request a new one.');
        }

        // Hash new password
        const passwordHash = await bcrypt.hash(dto.newPassword, 12);

        // Update password and mark token as used
        await this.prisma.$transaction([
            this.prisma.user.update({
                where: { id: resetToken.userId },
                data: { passwordHash },
            }),
            this.prisma.passwordResetToken.update({
                where: { id: resetToken.id },
                data: { usedAt: new Date() },
            }),
            // Revoke all existing refresh tokens for security
            this.prisma.refreshToken.updateMany({
                where: { userId: resetToken.userId, revokedAt: null },
                data: { revokedAt: new Date() },
            }),
        ]);

        return { message: 'Password reset successfully. You can now log in with your new password.' };
    }

    // ==========================================
    // REFRESH TOKEN
    // ==========================================
    async refreshToken(dto: RefreshTokenDto) {
        try {
            // Verify refresh token
            const payload = await this.jwtService.verifyAsync<JwtPayload>(
                dto.refreshToken,
                { secret: this.configService.get('JWT_REFRESH_SECRET') },
            );

            if (payload.type !== 'refresh') {
                throw new UnauthorizedException('Invalid token type');
            }

            // Find the stored refresh token
            const storedToken = await this.prisma.refreshToken.findFirst({
                where: {
                    token: dto.refreshToken,
                    userId: payload.sub,
                    revokedAt: null,
                    expiresAt: { gt: new Date() },
                },
                include: { user: true },
            });

            if (!storedToken) {
                throw new UnauthorizedException('Session expired. Please log in again.');
            }

            // Rotate refresh token - revoke old one
            await this.prisma.refreshToken.update({
                where: { id: storedToken.id },
                data: { revokedAt: new Date() },
            });

            // Generate new tokens
            const tokens = await this.generateTokens(
                storedToken.user.id,
                storedToken.user.email,
                storedToken.user.role,
            );

            // Link old token to new one for audit
            await this.prisma.refreshToken.update({
                where: { id: storedToken.id },
                data: { replacedByToken: tokens.refreshToken },
            });

            return tokens;
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }
            throw new UnauthorizedException('Session expired. Please log in again.');
        }
    }

    // ==========================================
    // LOGOUT
    // ==========================================
    async logout(userId: string, accessToken: string) {
        // Revoke all refresh tokens for this user
        await this.prisma.refreshToken.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: new Date() },
        });

        // Blacklist the current access token
        const decoded = this.jwtService.decode(accessToken) as JwtPayload;
        if (decoded?.exp) {
            const expiresIn = decoded.exp - Math.floor(Date.now() / 1000);
            if (expiresIn > 0) {
                await this.redisService.blacklistToken(accessToken, expiresIn);
            }
        }

        return { message: 'Logged out successfully' };
    }

    // ==========================================
    // HELPER METHODS
    // ==========================================
    private async generateTokens(userId: string, email: string, role: string) {
        const accessPayload: JwtPayload = {
            sub: userId,
            email,
            role,
            type: 'access',
        };

        const refreshPayload: JwtPayload = {
            sub: userId,
            email,
            role,
            type: 'refresh',
        };

        const [accessToken, refreshToken] = await Promise.all([
            this.jwtService.signAsync(accessPayload, {
                secret: this.configService.get('JWT_ACCESS_SECRET'),
                expiresIn: this.configService.get('JWT_ACCESS_EXPIRATION', '15m'),
            }),
            this.jwtService.signAsync(refreshPayload, {
                secret: this.configService.get('JWT_REFRESH_SECRET'),
                expiresIn: this.configService.get('JWT_REFRESH_EXPIRATION', '7d'),
            }),
        ]);

        // Store refresh token in database
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

        await this.prisma.refreshToken.create({
            data: {
                userId,
                token: refreshToken,
                expiresAt,
            },
        });

        return { accessToken, refreshToken };
    }

    private async generateAndSendOtp(userId: string, phone: string): Promise<boolean> {
        // Generate 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        // Store in Redis with expiration
        const expirationMinutes = this.configService.get<number>(
            'OTP_EXPIRATION_MINUTES',
            5,
        );
        await this.redisService.setOtp(userId, otp, expirationMinutes);

        // Set resend cooldown (30 seconds)
        const cooldownSeconds = this.configService.get<number>(
            'OTP_RESEND_COOLDOWN_SECONDS',
            30,
        );
        await this.redisService.setResendCooldown(userId, cooldownSeconds);

        // Send OTP via SMS using Twilio
        try {
            const sent = await this.smsService.sendOtp(phone, otp);
            if (!sent) {
                this.logger.warn(`SMS not delivered to ${phone}. OTP stored in Redis for verification.`);
            }
            return sent;
        } catch (error: any) {
            this.logger.error(`Failed to send OTP SMS to ${phone}: ${error?.message || JSON.stringify(error)}`);
            // OTP is still stored in Redis — user can still verify if they see server logs (dev mode)
            return false;
        }
    }

    private maskPhone(phone: string): string {
        if (phone.length <= 6) return phone;
        const start = phone.slice(0, phone.length - 6);
        const end = phone.slice(-3);
        return `${start}***${end}`;
    }
}
