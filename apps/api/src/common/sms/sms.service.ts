import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SmsService {
    private readonly logger = new Logger(SmsService.name);
    private twilioClient: any;
    private fromNumber: string;
    private isConfigured: boolean;

    constructor(private configService: ConfigService) {
        const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
        const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
        this.fromNumber = this.configService.get<string>('TWILIO_PHONE_NUMBER', '');

        if (accountSid && authToken && this.fromNumber) {
            try {
                // eslint-disable-next-line @typescript-eslint/no-var-requires
                const twilio = require('twilio');
                this.twilioClient = twilio(accountSid, authToken);
                this.isConfigured = true;
                this.logger.log('Twilio SMS service configured successfully');
            } catch (error) {
                this.logger.warn('Failed to initialize Twilio client', error);
                this.isConfigured = false;
            }
        } else {
            this.isConfigured = false;
            this.logger.warn(
                'Twilio credentials not configured. SMS will be logged to console only. ' +
                'Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER in .env',
            );
        }
    }

    /**
     * Send an OTP code via SMS to the given phone number.
     * Returns true if SMS was sent successfully, false otherwise.
     */
    async sendOtp(phone: string, code: string): Promise<boolean> {

        this.logger.log(`📲 Sending OTP to: ${phone} | code: ${code}`);
        this.logger.log(`📡 Twilio Config: ${this.isConfigured}`);
        const messageBody = `Your Bite Back verification code is: ${code}. It expires in 5 minutes. Do not share this code.`;

        if (!this.isConfigured) {
            this.logger.warn(
                `[DEV MODE] OTP for ${phone}: ${code} — Twilio not configured, SMS not sent`,
            );
            return false;
        }

        try {
            const message = await this.twilioClient.messages.create({
                body: messageBody,
                from: this.fromNumber,
                to: phone,
            });

            this.logger.log(
                `SMS sent successfully to ${phone} (SID: ${message.sid})`,
            );
            return true;
        } catch (error: any) {
            this.logger.error(
                `Failed to send SMS to ${phone}: ${error?.message || JSON.stringify(error)}`,
                error?.stack,
            );

            return false;
        }
    }
}
