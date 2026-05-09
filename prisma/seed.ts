import { PrismaClient, Role, PaymentMethodType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting seed...');

    // Clean existing data
    await prisma.$transaction([
        prisma.orderItemAddOn.deleteMany(),
        prisma.orderItem.deleteMany(),
        prisma.paymentTransaction.deleteMany(),
        prisma.order.deleteMany(),
        prisma.cartItemAddOn.deleteMany(),
        prisma.cartItem.deleteMany(),
        prisma.cart.deleteMany(),
        prisma.addOnOption.deleteMany(),
        prisma.addOnGroup.deleteMany(),
        prisma.menuItemImage.deleteMany(),
        prisma.menuItem.deleteMany(),
        prisma.menuCategory.deleteMany(),
        prisma.restaurantHours.deleteMany(),
        prisma.restaurant.deleteMany(),
        prisma.restaurantCategory.deleteMany(),
        prisma.promotion.deleteMany(),
        prisma.searchHistory.deleteMany(),
        prisma.paymentMethod.deleteMany(),
        prisma.location.deleteMany(),
        prisma.notificationSettings.deleteMany(),
        prisma.passwordResetToken.deleteMany(),
        prisma.phoneVerificationOtp.deleteMany(),
        prisma.refreshToken.deleteMany(),
        prisma.user.deleteMany(),
    ]);

    console.log('📦 Creating users...');

    // Create admin user
    const adminPassword = await bcrypt.hash('Admin123!', 12);
    const admin = await prisma.user.create({
        data: {
            email: 'admin@biteback.com',
            phone: '+201000000000',
            passwordHash: adminPassword,
            fullName: 'Admin User',
            role: Role.ADMIN,
            isPhoneVerified: true,
            isEmailVerified: true,
        },
    });

    // Create restaurant owner
    const ownerPassword = await bcrypt.hash('Owner123!', 12);
    const owner = await prisma.user.create({
        data: {
            email: 'owner@restaurant.com',
            phone: '+201111111111',
            passwordHash: ownerPassword,
            fullName: 'Restaurant Owner',
            role: Role.RESTAURANT_OWNER,
            isPhoneVerified: true,
            isEmailVerified: true,
        },
    });

    // Create test user
    const userPassword = await bcrypt.hash('User123!', 12);
    const testUser = await prisma.user.create({
        data: {
            email: 'user@test.com',
            phone: '+201234567890',
            passwordHash: userPassword,
            fullName: 'Test User',
            role: Role.USER,
            isPhoneVerified: true,
            isEmailVerified: true,
        },
    });

    // Create notification settings for all users
    await prisma.notificationSettings.createMany({
        data: [
            { userId: admin.id },
            { userId: owner.id },
            { userId: testUser.id },
        ],
    });

    // Create payment method for test user
    await prisma.paymentMethod.create({
        data: {
            userId: testUser.id,
            type: PaymentMethodType.CREDIT_CARD,
            cardToken: 'tok_demo_visa_4242',
            lastFourDigits: '4242',
            cardBrand: 'Visa',
            expiryMonth: 12,
            expiryYear: 2025,
            isDefault: true,
        },
    });

    // Create location for test user
    await prisma.location.create({
        data: {
            userId: testUser.id,
            label: 'Home',
            address: '123 Main Street, Cairo, Egypt',
            building: 'Tower A',
            floor: '5',
            apartment: '502',
            landmark: 'Near the main mall',
            latitude: 30.0444,
            longitude: 31.2357,
            isDefault: true,
        },
    });

    console.log('🏪 Creating restaurant categories...');

    // Create restaurant categories
    const categories = await Promise.all([
        prisma.restaurantCategory.create({
            data: { name: 'Fast Food', slug: 'fast-food', description: 'Quick and delicious meals', sortOrder: 1 },
        }),
        prisma.restaurantCategory.create({
            data: { name: 'Pizza', slug: 'pizza', description: 'Italian pizza and more', sortOrder: 2 },
        }),
        prisma.restaurantCategory.create({
            data: { name: 'Asian', slug: 'asian', description: 'Asian cuisine and flavors', sortOrder: 3 },
        }),
        prisma.restaurantCategory.create({
            data: { name: 'Healthy', slug: 'healthy', description: 'Fresh and nutritious options', sortOrder: 4 },
        }),
        prisma.restaurantCategory.create({
            data: { name: 'Desserts', slug: 'desserts', description: 'Sweet treats and desserts', sortOrder: 5 },
        }),
        prisma.restaurantCategory.create({
            data: { name: 'Grills', slug: 'grills', description: 'Steaks, BBQ and grills', sortOrder: 6 },
        }),
        prisma.restaurantCategory.create({
            data: { name: 'Middle Eastern', slug: 'middle-eastern', description: 'Shawarma, falafel and local favorites', sortOrder: 7 },
        }),
    ]);

    console.log('🍔 Creating restaurants...');

    // Helper to generate hours
    const generateHours = (restaurantId: string, openTime = '10:00', closeTime = '23:00') => {
        return Array.from({ length: 7 }).map((_, dayOfWeek) => ({
            restaurantId,
            dayOfWeek,
            openTime,
            closeTime,
            isClosed: false,
        }));
    };

    // 1. Burger Palace
    const burgerKing = await prisma.restaurant.create({
        data: {
            ownerId: owner.id,
            name: 'Burger Palace',
            slug: 'burger-palace',
            description: 'The best burgers in town with premium ingredients',
            address: '456 Food Court, Cairo',
            categoryId: categories[0].id,
            cuisineTypes: ['American', 'Fast Food'],
            rating: 4.5,
            reviewCount: 234,
            deliveryFee: 25,
            minOrderAmount: 100,
            avgDeliveryTime: 30,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(burgerKing.id) });

    // 2. Pizza House
    const pizzaHouse = await prisma.restaurant.create({
        data: {
            ownerId: owner.id,
            name: 'Pizza House',
            slug: 'pizza-house',
            description: 'Authentic Italian pizzas baked in wood-fired oven',
            address: '789 Italian Street, Cairo',
            categoryId: categories[1].id,
            cuisineTypes: ['Italian', 'Pizza'],
            rating: 4.7,
            reviewCount: 456,
            deliveryFee: 20,
            minOrderAmount: 150,
            avgDeliveryTime: 40,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(pizzaHouse.id, '12:00', '23:59') });

    // 3. Sushi Master
    const sushiMaster = await prisma.restaurant.create({
        data: {
            name: 'Sushi Master',
            slug: 'sushi-master',
            description: 'Fresh sushi and Japanese cuisine',
            address: '321 Japan Avenue, Cairo',
            categoryId: categories[2].id,
            cuisineTypes: ['Japanese', 'Sushi', 'Asian'],
            rating: 4.8,
            reviewCount: 189,
            deliveryFee: 35,
            minOrderAmount: 200,
            avgDeliveryTime: 45,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(sushiMaster.id, '13:00', '23:00') });

    // 4. The Grill House
    const grillHouse = await prisma.restaurant.create({
        data: {
            ownerId: owner.id,
            name: 'The Grill House',
            slug: 'the-grill-house',
            description: 'Premium steaks and BBQ ribs',
            address: '101 Meat St, Cairo',
            categoryId: categories[5].id, // Grills
            cuisineTypes: ['Grill', 'American', 'BBQ'],
            rating: 4.6,
            reviewCount: 312,
            deliveryFee: 40,
            minOrderAmount: 250,
            avgDeliveryTime: 50,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(grillHouse.id, '14:00', '00:00') });

    // 5. Shawarma Street
    const shawarmaStreet = await prisma.restaurant.create({
        data: {
            ownerId: owner.id,
            name: 'Shawarma Street',
            slug: 'shawarma-street',
            description: 'Authentic Middle Eastern shawarma and falafel',
            address: '55 Local Market, Cairo',
            categoryId: categories[6].id, // Middle Eastern
            cuisineTypes: ['Middle Eastern', 'Fast Food', 'Street Food'],
            rating: 4.9,
            reviewCount: 890,
            deliveryFee: 15,
            minOrderAmount: 50,
            avgDeliveryTime: 25,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(shawarmaStreet.id, '09:00', '02:00') });

    // 6. Pasta La Vista
    const pastaLaVista = await prisma.restaurant.create({
        data: {
            name: 'Pasta La Vista',
            slug: 'pasta-la-vista',
            description: 'Fresh homemade pasta and Italian specialties',
            address: '12 Roma Blvd, Cairo',
            categoryId: categories[1].id, // Pizza (Italian)
            cuisineTypes: ['Italian', 'Pasta'],
            rating: 4.4,
            reviewCount: 156,
            deliveryFee: 30,
            minOrderAmount: 180,
            avgDeliveryTime: 40,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(pastaLaVista.id, '11:00', '22:00') });

    // 7. Green Bowl
    const greenBowl = await prisma.restaurant.create({
        data: {
            name: 'Green Bowl',
            slug: 'green-bowl',
            description: 'Healthy salads, poke bowls and smoothies',
            address: '88 Fitness Way, Cairo',
            categoryId: categories[3].id, // Healthy
            cuisineTypes: ['Healthy', 'Salads', 'Vegan'],
            rating: 4.7,
            reviewCount: 420,
            deliveryFee: 20,
            minOrderAmount: 120,
            avgDeliveryTime: 20,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(greenBowl.id, '08:00', '20:00') });

    // 8. Sweet Tooth
    const sweetTooth = await prisma.restaurant.create({
        data: {
            name: 'Sweet Tooth',
            slug: 'sweet-tooth',
            description: 'Delicious cakes, waffles, and milkshakes',
            address: '77 Dessert Lane, Cairo',
            categoryId: categories[4].id, // Desserts
            cuisineTypes: ['Desserts', 'Bakery'],
            rating: 4.8,
            reviewCount: 560,
            deliveryFee: 15,
            minOrderAmount: 80,
            avgDeliveryTime: 25,
            isActive: true,
            isOpen: true,
        },
    });
    await prisma.restaurantHours.createMany({ data: generateHours(sweetTooth.id, '10:00', '23:30') });

    console.log('📋 Creating menu categories and items...');

    // ============================================
    // 1. Burger Palace Menu
    // ============================================
    const burgerMainCat = await prisma.menuCategory.create({
        data: { restaurantId: burgerKing.id, name: 'Signature Burgers', description: 'Our hand-crafted burger lineup', sortOrder: 1 },
    });
    const burgerChickenCat = await prisma.menuCategory.create({
        data: { restaurantId: burgerKing.id, name: 'Chicken Burgers', description: 'Crispy and grilled chicken options', sortOrder: 2 },
    });
    const burgerSidesCat = await prisma.menuCategory.create({
        data: { restaurantId: burgerKing.id, name: 'Sides & Extras', description: 'Perfect accompaniments', sortOrder: 3 },
    });
    const burgerDrinksCat = await prisma.menuCategory.create({
        data: { restaurantId: burgerKing.id, name: 'Drinks', description: 'Cold beverages and shakes', sortOrder: 4 },
    });

    const classicBurger = await prisma.menuItem.create({
        data: { categoryId: burgerMainCat.id, name: 'Classic Smash Burger', description: 'Double smashed beef patty, American cheese, pickles, special sauce on a brioche bun', price: 95, isPopular: true, preparationTime: 12, sortOrder: 1 },
    });
    const doubleBurger = await prisma.menuItem.create({
        data: { categoryId: burgerMainCat.id, name: 'Double Trouble Burger', description: 'Two 150g beef patties, double cheddar, caramelized onions, jalapeños', price: 145, isPopular: true, preparationTime: 15, sortOrder: 2 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: burgerMainCat.id, name: 'Mushroom Swiss Burger', description: 'Beef patty, sautéed mushrooms, Swiss cheese, garlic aioli', price: 125, preparationTime: 14, sortOrder: 3 },
            { categoryId: burgerMainCat.id, name: 'BBQ Bacon Burger', description: 'Beef patty, crispy bacon, BBQ sauce, cheddar, onion rings on top', price: 155, preparationTime: 15, sortOrder: 4 },
            { categoryId: burgerChickenCat.id, name: 'Crispy Chicken Burger', description: 'Buttermilk-fried chicken fillet, coleslaw, pickles, honey mustard', price: 100, isPopular: true, preparationTime: 14, sortOrder: 1 },
            { categoryId: burgerChickenCat.id, name: 'Spicy Nashville Chicken', description: 'Hot-sauce-marinated crispy chicken, pickles, jalapeño mayo', price: 110, preparationTime: 14, sortOrder: 2 },
            { categoryId: burgerChickenCat.id, name: 'Grilled Chicken Burger', description: 'Herb-grilled chicken breast, lettuce, tomato, tzatziki', price: 105, preparationTime: 13, sortOrder: 3 },
            { categoryId: burgerSidesCat.id, name: 'Classic Fries', description: 'Golden crispy fries with sea salt', price: 35, isPopular: true, preparationTime: 8, sortOrder: 1 },
            { categoryId: burgerSidesCat.id, name: 'Loaded Cheese Fries', description: 'Fries smothered in cheddar sauce and jalapeños', price: 55, preparationTime: 10, sortOrder: 2 },
            { categoryId: burgerSidesCat.id, name: 'Onion Rings', description: 'Thick-cut battered onion rings', price: 45, preparationTime: 10, sortOrder: 3 },
            { categoryId: burgerSidesCat.id, name: 'Coleslaw', description: 'Creamy homemade coleslaw', price: 25, preparationTime: 2, sortOrder: 4 },
            { categoryId: burgerDrinksCat.id, name: 'Vanilla Milkshake', description: 'Thick hand-blended vanilla milkshake', price: 65, preparationTime: 5, sortOrder: 1 },
            { categoryId: burgerDrinksCat.id, name: 'Chocolate Milkshake', description: 'Rich Belgian chocolate shake', price: 65, preparationTime: 5, sortOrder: 2 },
            { categoryId: burgerDrinksCat.id, name: 'Fresh Lemonade', description: 'Freshly squeezed with mint', price: 35, preparationTime: 3, sortOrder: 3 },
            { categoryId: burgerDrinksCat.id, name: 'Soft Drink', description: 'Cola, Sprite, or Fanta — 500ml', price: 20, preparationTime: 1, sortOrder: 4 },
        ],
    });

    // Classic Burger add-ons
    const burgerSizeGrp = await prisma.addOnGroup.create({
        data: { menuItemId: classicBurger.id, name: 'Size', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: burgerSizeGrp.id, name: 'Regular (150g)', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: burgerSizeGrp.id, name: 'Large (200g)', price: 30, sortOrder: 2 },
            { groupId: burgerSizeGrp.id, name: 'XL (250g)', price: 55, sortOrder: 3 },
        ],
    });
    const burgerExtrasGrp = await prisma.addOnGroup.create({
        data: { menuItemId: classicBurger.id, name: 'Add Extras', isRequired: false, minSelect: 0, maxSelect: 5, sortOrder: 2 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: burgerExtrasGrp.id, name: 'Extra Cheese', price: 15, sortOrder: 1 },
            { groupId: burgerExtrasGrp.id, name: 'Crispy Bacon', price: 25, sortOrder: 2 },
            { groupId: burgerExtrasGrp.id, name: 'Fried Egg', price: 15, sortOrder: 3 },
            { groupId: burgerExtrasGrp.id, name: 'Avocado Slices', price: 30, sortOrder: 4 },
            { groupId: burgerExtrasGrp.id, name: 'Jalapeños', price: 10, sortOrder: 5 },
        ],
    });
    // Double Burger add-ons
    const doubleSauceGrp = await prisma.addOnGroup.create({
        data: { menuItemId: doubleBurger.id, name: 'Sauce Choice', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: doubleSauceGrp.id, name: 'Special Sauce', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: doubleSauceGrp.id, name: 'BBQ Sauce', price: 0, sortOrder: 2 },
            { groupId: doubleSauceGrp.id, name: 'Sriracha Mayo', price: 0, sortOrder: 3 },
        ],
    });

    // ============================================
    // 2. Pizza House Menu
    // ============================================
    const pizzaClassicCat = await prisma.menuCategory.create({
        data: { restaurantId: pizzaHouse.id, name: 'Classic Pizzas', description: 'Timeless Italian favourites', sortOrder: 1 },
    });
    const pizzaSpecialCat = await prisma.menuCategory.create({
        data: { restaurantId: pizzaHouse.id, name: 'Specialty Pizzas', description: 'Our chef\'s creations', sortOrder: 2 },
    });
    const pizzaPastaCat = await prisma.menuCategory.create({
        data: { restaurantId: pizzaHouse.id, name: 'Pasta & Sides', description: 'Italian sides and pasta', sortOrder: 3 },
    });

    const margherita = await prisma.menuItem.create({
        data: { categoryId: pizzaClassicCat.id, name: 'Margherita', description: 'San Marzano tomato, buffalo mozzarella, fresh basil, extra virgin olive oil', price: 130, isPopular: true, preparationTime: 18, sortOrder: 1 },
    });
    const pepperoniPizza = await prisma.menuItem.create({
        data: { categoryId: pizzaClassicCat.id, name: 'Pepperoni', description: 'Generous pepperoni, mozzarella, tomato base, oregano', price: 155, isPopular: true, preparationTime: 20, sortOrder: 2 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: pizzaClassicCat.id, name: 'Quattro Formaggi', description: 'Mozzarella, gorgonzola, parmesan, ricotta blend', price: 165, preparationTime: 20, sortOrder: 3 },
            { categoryId: pizzaClassicCat.id, name: 'Napoletana', description: 'Tomato, anchovies, black olives, capers, oregano', price: 145, preparationTime: 18, sortOrder: 4 },
            { categoryId: pizzaSpecialCat.id, name: 'BBQ Chicken Supreme', description: 'Grilled chicken, red onion, peppers, BBQ sauce, mozzarella', price: 175, isPopular: true, preparationTime: 22, sortOrder: 1 },
            { categoryId: pizzaSpecialCat.id, name: 'Truffle Mushroom', description: 'Wild mushrooms, truffle oil, mozzarella, thyme, rocket salad', price: 190, preparationTime: 22, sortOrder: 2 },
            { categoryId: pizzaSpecialCat.id, name: 'Meat Feast', description: 'Pepperoni, beef mince, chicken, sausage, mozzarella', price: 200, preparationTime: 24, sortOrder: 3 },
            { categoryId: pizzaSpecialCat.id, name: 'Veggie Delight', description: 'Roasted peppers, artichoke, sun-dried tomatoes, spinach, feta', price: 155, preparationTime: 20, sortOrder: 4 },
            { categoryId: pizzaPastaCat.id, name: 'Garlic Bread', description: 'Toasted baguette with herb butter and garlic', price: 55, preparationTime: 8, sortOrder: 1 },
            { categoryId: pizzaPastaCat.id, name: 'Caesar Salad', description: 'Romaine, parmesan shavings, croutons, Caesar dressing', price: 85, preparationTime: 5, sortOrder: 2 },
            { categoryId: pizzaPastaCat.id, name: 'Tiramisu', description: 'Classic Italian dessert with mascarpone and espresso', price: 80, preparationTime: 3, sortOrder: 3 },
        ],
    });

    const pizzaSizeGrp = await prisma.addOnGroup.create({
        data: { menuItemId: margherita.id, name: 'Size', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: pizzaSizeGrp.id, name: 'Small 8"', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: pizzaSizeGrp.id, name: 'Medium 10"', price: 35, sortOrder: 2 },
            { groupId: pizzaSizeGrp.id, name: 'Large 12"', price: 60, sortOrder: 3 },
            { groupId: pizzaSizeGrp.id, name: 'Family 14"', price: 90, sortOrder: 4 },
        ],
    });
    const pizzaCrustGrp = await prisma.addOnGroup.create({
        data: { menuItemId: margherita.id, name: 'Crust Type', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 2 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: pizzaCrustGrp.id, name: 'Thin Crust', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: pizzaCrustGrp.id, name: 'Thick Crust', price: 15, sortOrder: 2 },
            { groupId: pizzaCrustGrp.id, name: 'Stuffed Crust', price: 30, sortOrder: 3 },
        ],
    });
    const pepperoniSizeGrp = await prisma.addOnGroup.create({
        data: { menuItemId: pepperoniPizza.id, name: 'Size', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: pepperoniSizeGrp.id, name: 'Medium 10"', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: pepperoniSizeGrp.id, name: 'Large 12"', price: 40, sortOrder: 2 },
            { groupId: pepperoniSizeGrp.id, name: 'Family 14"', price: 75, sortOrder: 3 },
        ],
    });

    // ============================================
    // 3. Sushi Master Menu
    // ============================================
    const sushiRollsCat = await prisma.menuCategory.create({
        data: { restaurantId: sushiMaster.id, name: 'Maki Rolls', description: 'Classic and modern sushi rolls (8 pcs)', sortOrder: 1 },
    });
    const sushiNigiriCat = await prisma.menuCategory.create({
        data: { restaurantId: sushiMaster.id, name: 'Nigiri & Sashimi', description: 'Fresh cuts over rice or alone', sortOrder: 2 },
    });
    const sushiAppetizersCat = await prisma.menuCategory.create({
        data: { restaurantId: sushiMaster.id, name: 'Appetizers', description: 'Start your meal right', sortOrder: 3 },
    });

    const caliRoll = await prisma.menuItem.create({
        data: { categoryId: sushiRollsCat.id, name: 'California Roll', description: 'Crab meat, cucumber, avocado, tobiko', price: 95, isPopular: true, preparationTime: 10, sortOrder: 1 },
    });
    const spicyTunaRoll = await prisma.menuItem.create({
        data: { categoryId: sushiRollsCat.id, name: 'Spicy Tuna Roll', description: 'Fresh tuna, spicy mayo, scallions, sesame', price: 115, isPopular: true, preparationTime: 10, sortOrder: 2 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: sushiRollsCat.id, name: 'Dragon Roll', description: 'Eel, cucumber, topped with avocado and sweet sauce', price: 155, preparationTime: 15, sortOrder: 3 },
            { categoryId: sushiRollsCat.id, name: 'Crunchy Shrimp Roll', description: 'Tempura shrimp, spicy mayo, crispy panko', price: 125, preparationTime: 12, sortOrder: 4 },
            { categoryId: sushiNigiriCat.id, name: 'Salmon Nigiri (2pcs)', description: 'Fresh salmon over sushi rice', price: 75, isPopular: true, preparationTime: 5, sortOrder: 1 },
            { categoryId: sushiNigiriCat.id, name: 'Tuna Sashimi (4pcs)', description: 'Premium cut fresh tuna', price: 140, preparationTime: 5, sortOrder: 2 },
            { categoryId: sushiAppetizersCat.id, name: 'Edamame', description: 'Steamed soybeans with sea salt', price: 45, preparationTime: 5, sortOrder: 1 },
            { categoryId: sushiAppetizersCat.id, name: 'Miso Soup', description: 'Traditional tofu and wakame soup', price: 40, preparationTime: 5, sortOrder: 2 },
            { categoryId: sushiAppetizersCat.id, name: 'Shrimp Tempura (4pcs)', description: 'Crispy fried shrimp with tempura dip', price: 95, preparationTime: 10, sortOrder: 3 },
        ],
    });

    const sushiExtrasGrp = await prisma.addOnGroup.create({
        data: { menuItemId: caliRoll.id, name: 'Extras', isRequired: false, minSelect: 0, maxSelect: 3, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: sushiExtrasGrp.id, name: 'Extra Soy Sauce', price: 0, sortOrder: 1 },
            { groupId: sushiExtrasGrp.id, name: 'Spicy Mayo Dip', price: 15, sortOrder: 2 },
            { groupId: sushiExtrasGrp.id, name: 'Extra Ginger', price: 10, sortOrder: 3 },
        ],
    });

    const tunaExtrasGrp = await prisma.addOnGroup.create({
        data: { menuItemId: spicyTunaRoll.id, name: 'Extras', isRequired: false, minSelect: 0, maxSelect: 3, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: tunaExtrasGrp.id, name: 'Crunchy Flakes', price: 10, sortOrder: 1 },
            { groupId: tunaExtrasGrp.id, name: 'Extra Spicy Mayo', price: 15, sortOrder: 2 },
        ],
    });

    // ============================================
    // 4. The Grill House Menu
    // ============================================
    const steaksCat = await prisma.menuCategory.create({
        data: { restaurantId: grillHouse.id, name: 'Premium Steaks', description: 'USDA Prime and Angus beef', sortOrder: 1 },
    });
    const ribsCat = await prisma.menuCategory.create({
        data: { restaurantId: grillHouse.id, name: 'Ribs & Chicken', description: 'Slow-cooked and wood-fired', sortOrder: 2 },
    });
    const grillSidesCat = await prisma.menuCategory.create({
        data: { restaurantId: grillHouse.id, name: 'Steakhouse Sides', description: 'Classic steak accompaniments', sortOrder: 3 },
    });

    const ribeye = await prisma.menuItem.create({
        data: { categoryId: steaksCat.id, name: 'Ribeye Steak (300g)', description: 'Rich, juicy, well-marbled Angus beef', price: 450, isPopular: true, preparationTime: 25, sortOrder: 1 },
    });
    const tenderloin = await prisma.menuItem.create({
        data: { categoryId: steaksCat.id, name: 'Filet Mignon (200g)', description: 'The most tender cut, lean and buttery', price: 520, isPopular: true, preparationTime: 25, sortOrder: 2 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: steaksCat.id, name: 'T-Bone Steak (400g)', description: 'Classic bone-in steak, best of both worlds', price: 580, preparationTime: 30, sortOrder: 3 },
            { categoryId: ribsCat.id, name: 'BBQ Beef Ribs', description: 'Slow-smoked short ribs smothered in house BBQ', price: 380, isPopular: true, preparationTime: 20, sortOrder: 1 },
            { categoryId: ribsCat.id, name: 'Half Grilled Chicken', description: 'Marinated in herbs and garlic, flame-grilled', price: 210, preparationTime: 25, sortOrder: 2 },
            { categoryId: grillSidesCat.id, name: 'Creamed Spinach', description: 'Classic steakhouse side with parmesan', price: 65, preparationTime: 10, sortOrder: 1 },
            { categoryId: grillSidesCat.id, name: 'Mashed Potatoes', description: 'Buttery and smooth with garlic', price: 50, preparationTime: 10, sortOrder: 2 },
            { categoryId: grillSidesCat.id, name: 'Grilled Asparagus', description: 'Charred asparagus with lemon zest', price: 75, preparationTime: 10, sortOrder: 3 },
            { categoryId: grillSidesCat.id, name: 'Mac & Cheese', description: 'Four-cheese baked macaroni', price: 85, preparationTime: 15, sortOrder: 4 },
        ],
    });

    const donenessGrp = await prisma.addOnGroup.create({
        data: { menuItemId: ribeye.id, name: 'Steak Doneness', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: donenessGrp.id, name: 'Rare', price: 0, sortOrder: 1 },
            { groupId: donenessGrp.id, name: 'Medium Rare', price: 0, sortOrder: 2 },
            { groupId: donenessGrp.id, name: 'Medium', price: 0, isDefault: true, sortOrder: 3 },
            { groupId: donenessGrp.id, name: 'Medium Well', price: 0, sortOrder: 4 },
            { groupId: donenessGrp.id, name: 'Well Done', price: 0, sortOrder: 5 },
        ],
    });
    const sauceGrp = await prisma.addOnGroup.create({
        data: { menuItemId: ribeye.id, name: 'Included Sauce', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 2 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: sauceGrp.id, name: 'Peppercorn Sauce', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: sauceGrp.id, name: 'Mushroom Sauce', price: 0, sortOrder: 2 },
            { groupId: sauceGrp.id, name: 'Chimichurri', price: 0, sortOrder: 3 },
        ],
    });
    
    // Copy doneness for tenderloin
    const tenderloinDonenessGrp = await prisma.addOnGroup.create({
        data: { menuItemId: tenderloin.id, name: 'Steak Doneness', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: tenderloinDonenessGrp.id, name: 'Rare', price: 0, sortOrder: 1 },
            { groupId: tenderloinDonenessGrp.id, name: 'Medium Rare', price: 0, sortOrder: 2 },
            { groupId: tenderloinDonenessGrp.id, name: 'Medium', price: 0, isDefault: true, sortOrder: 3 },
            { groupId: tenderloinDonenessGrp.id, name: 'Medium Well', price: 0, sortOrder: 4 },
            { groupId: tenderloinDonenessGrp.id, name: 'Well Done', price: 0, sortOrder: 5 },
        ],
    });

    // ============================================
    // 5. Shawarma Street Menu
    // ============================================
    const wrapsCategory = await prisma.menuCategory.create({
        data: { restaurantId: shawarmaStreet.id, name: 'Shawarma Wraps', description: 'Authentic Syrian style wraps', sortOrder: 1 },
    });
    const plattersCategory = await prisma.menuCategory.create({
        data: { restaurantId: shawarmaStreet.id, name: 'Meals & Platters', description: 'Served with fries, garlic dip, and pickles', sortOrder: 2 },
    });
    const shawarmaSidesCat = await prisma.menuCategory.create({
        data: { restaurantId: shawarmaStreet.id, name: 'Appetizers & Sides', sortOrder: 3 },
    });

    const chickenShawarma = await prisma.menuItem.create({
        data: { categoryId: wrapsCategory.id, name: 'Chicken Shawarma Wrap', description: 'Thinly sliced marinated chicken, garlic sauce, pickles', price: 65, isPopular: true, preparationTime: 5, sortOrder: 1 },
    });
    const beefShawarma = await prisma.menuItem.create({
        data: { categoryId: wrapsCategory.id, name: 'Beef Shawarma Wrap', description: 'Marinated beef, tahini, parsley, onion, sumac', price: 75, isPopular: true, preparationTime: 5, sortOrder: 2 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: plattersCategory.id, name: 'Arabi Chicken Meal', description: 'Sliced chicken wrap served with fries and coleslaw', price: 140, isPopular: true, preparationTime: 10, sortOrder: 1 },
            { categoryId: plattersCategory.id, name: 'Mixed Shawarma Platter', description: 'Chicken and beef shawarma over rice', price: 160, preparationTime: 12, sortOrder: 2 },
            { categoryId: shawarmaSidesCat.id, name: 'French Fries', description: 'Crispy golden fries', price: 30, preparationTime: 5, sortOrder: 1 },
            { categoryId: shawarmaSidesCat.id, name: 'Hummus', description: 'Creamy chickpea dip with olive oil', price: 35, preparationTime: 2, sortOrder: 2 },
            { categoryId: shawarmaSidesCat.id, name: 'Garlic Dip (Toum)', description: 'Extra fluffy garlic sauce', price: 15, preparationTime: 1, sortOrder: 3 },
        ],
    });

    const wrapSizeGrp = await prisma.addOnGroup.create({
        data: { menuItemId: chickenShawarma.id, name: 'Size', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: wrapSizeGrp.id, name: 'Medium', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: wrapSizeGrp.id, name: 'Large', price: 20, sortOrder: 2 },
        ],
    });
    const shawarmaExtras = await prisma.addOnGroup.create({
        data: { menuItemId: chickenShawarma.id, name: 'Add-ons', isRequired: false, minSelect: 0, maxSelect: 4, sortOrder: 2 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: shawarmaExtras.id, name: 'Extra Garlic', price: 5, sortOrder: 1 },
            { groupId: shawarmaExtras.id, name: 'Spicy Sauce', price: 5, sortOrder: 2 },
            { groupId: shawarmaExtras.id, name: 'Pomegranate Molasses', price: 10, sortOrder: 3 },
            { groupId: shawarmaExtras.id, name: 'Cheese', price: 15, sortOrder: 4 },
        ],
    });

    // Copy size group to beef
    const beefSizeGrp = await prisma.addOnGroup.create({
        data: { menuItemId: beefShawarma.id, name: 'Size', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: beefSizeGrp.id, name: 'Medium', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: beefSizeGrp.id, name: 'Large', price: 25, sortOrder: 2 },
        ],
    });

    // ============================================
    // 6. Pasta La Vista Menu
    // ============================================
    const pastaClassicCategory = await prisma.menuCategory.create({
        data: { restaurantId: pastaLaVista.id, name: 'Classic Pastas', description: 'Traditional Italian recipes', sortOrder: 1 },
    });
    const bakedPastaCat = await prisma.menuCategory.create({
        data: { restaurantId: pastaLaVista.id, name: 'Oven Baked', description: 'Baked to perfection with cheese', sortOrder: 2 },
    });

    const alfredo = await prisma.menuItem.create({
        data: { categoryId: pastaClassicCategory.id, name: 'Fettuccine Alfredo', description: 'Creamy mushroom and grilled chicken', price: 180, isPopular: true, preparationTime: 18, sortOrder: 1 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: pastaClassicCategory.id, name: 'Spaghetti Bolognese', description: 'Slow-cooked beef ragu', price: 160, preparationTime: 15, sortOrder: 2 },
            { categoryId: pastaClassicCategory.id, name: 'Penne Arrabbiata', description: 'Spicy tomato sauce, garlic, parsley', price: 130, preparationTime: 12, sortOrder: 3 },
            { categoryId: bakedPastaCat.id, name: 'Beef Lasagna', description: 'Layers of pasta, ragu, bechamel and mozzarella', price: 190, isPopular: true, preparationTime: 25, sortOrder: 1 },
            { categoryId: bakedPastaCat.id, name: 'Baked Macaroni', description: 'Egyptian style pasta bechamel with minced beef', price: 150, preparationTime: 20, sortOrder: 2 },
        ]
    });

    const pastaExtrasGrp = await prisma.addOnGroup.create({
        data: { menuItemId: alfredo.id, name: 'Extras', isRequired: false, minSelect: 0, maxSelect: 2, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: pastaExtrasGrp.id, name: 'Extra Parmesan', price: 20, sortOrder: 1 },
            { groupId: pastaExtrasGrp.id, name: 'Extra Chicken', price: 40, sortOrder: 2 },
        ]
    });

    // ============================================
    // 7. Green Bowl Menu
    // ============================================
    const bowlsCategory = await prisma.menuCategory.create({
        data: { restaurantId: greenBowl.id, name: 'Poke & Bowls', description: 'Healthy and filling bowls', sortOrder: 1 },
    });
    const saladCategory = await prisma.menuCategory.create({
        data: { restaurantId: greenBowl.id, name: 'Fresh Salads', sortOrder: 2 },
    });
    const smoothiesCat = await prisma.menuCategory.create({
        data: { restaurantId: greenBowl.id, name: 'Smoothies', sortOrder: 3 },
    });

    const pokeBowl = await prisma.menuItem.create({
        data: { categoryId: bowlsCategory.id, name: 'Salmon Poke Bowl', description: 'Fresh raw salmon, edamame, avocado, mango, sesame', price: 220, isPopular: true, preparationTime: 10, sortOrder: 1 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: bowlsCategory.id, name: 'Teriyaki Chicken Bowl', description: 'Grilled chicken, broccoli, carrots, teriyaki sauce', price: 170, preparationTime: 15, sortOrder: 2 },
            { categoryId: saladCategory.id, name: 'Quinoa Avocado Salad', description: 'Mixed greens, quinoa, cherry tomatoes, lemon vinaigrette', price: 120, preparationTime: 8, sortOrder: 1 },
            { categoryId: saladCategory.id, name: 'Greek Salad', description: 'Cucumber, tomato, feta, olives, red onion', price: 95, preparationTime: 8, sortOrder: 2 },
            { categoryId: smoothiesCat.id, name: 'Green Detox', description: 'Spinach, green apple, celery, ginger', price: 65, preparationTime: 5, sortOrder: 1 },
            { categoryId: smoothiesCat.id, name: 'Berry Blast', description: 'Mixed berries, banana, almond milk', price: 75, preparationTime: 5, sortOrder: 2 },
        ],
    });

    const baseGroup = await prisma.addOnGroup.create({
        data: { menuItemId: pokeBowl.id, name: 'Choose Your Base', isRequired: true, minSelect: 1, maxSelect: 1, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: baseGroup.id, name: 'Sushi Rice', price: 0, isDefault: true, sortOrder: 1 },
            { groupId: baseGroup.id, name: 'Brown Rice', price: 10, sortOrder: 2 },
            { groupId: baseGroup.id, name: 'Quinoa', price: 20, sortOrder: 3 },
            { groupId: baseGroup.id, name: 'Mixed Greens', price: 0, sortOrder: 4 },
        ],
    });

    // ============================================
    // 8. Sweet Tooth Menu
    // ============================================
    const dessertsCategory = await prisma.menuCategory.create({
        data: { restaurantId: sweetTooth.id, name: 'Waffles & Crepes', sortOrder: 1 },
    });
    const cakesCat = await prisma.menuCategory.create({
        data: { restaurantId: sweetTooth.id, name: 'Cakes & Bakery', sortOrder: 2 },
    });

    const waffle = await prisma.menuItem.create({
        data: { categoryId: dessertsCategory.id, name: 'Belgian Chocolate Waffle', description: 'Topped with milk and white chocolate', price: 90, isPopular: true, preparationTime: 10, sortOrder: 1 },
    });
    await prisma.menuItem.createMany({
        data: [
            { categoryId: dessertsCategory.id, name: 'Nutella Crepe', description: 'Classic French crepe filled with Nutella', price: 85, isPopular: true, preparationTime: 8, sortOrder: 2 },
            { categoryId: cakesCat.id, name: 'San Sebastian Cheesecake', description: 'Burnt basque cheesecake', price: 120, preparationTime: 2, sortOrder: 1 },
            { categoryId: cakesCat.id, name: 'Molten Chocolate Cake', description: 'Warm chocolate lava cake', price: 110, preparationTime: 8, sortOrder: 2 },
        ],
    });

    const toppingGroup = await prisma.addOnGroup.create({
        data: { menuItemId: waffle.id, name: 'Extra Toppings', isRequired: false, minSelect: 0, maxSelect: 4, sortOrder: 1 },
    });
    await prisma.addOnOption.createMany({
        data: [
            { groupId: toppingGroup.id, name: 'Vanilla Ice Cream Scoop', price: 25, sortOrder: 1 },
            { groupId: toppingGroup.id, name: 'Extra Chocolate Sauce', price: 15, sortOrder: 2 },
            { groupId: toppingGroup.id, name: 'Fresh Strawberries', price: 20, sortOrder: 3 },
            { groupId: toppingGroup.id, name: 'Crushed Nuts', price: 15, sortOrder: 4 },
        ],
    });

    console.log('🎉 Creating promotions...');

    // Create promotions
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    await prisma.promotion.createMany({
        data: [
            {
                restaurantId: burgerKing.id,
                title: 'First Order 20% Off',
                description: 'Get 20% off your first order at Burger Palace!',
                code: 'FIRST20',
                discountType: 'PERCENTAGE',
                discountValue: 20,
                minOrderAmount: 100,
                maxDiscount: 50,
                startDate: new Date(),
                endDate: nextMonth,
                isActive: true,
            },
            {
                restaurantId: pizzaHouse.id,
                title: 'Free Delivery Week',
                description: 'Free delivery on all orders this week!',
                code: 'FREEDEL',
                discountType: 'FIXED_AMOUNT',
                discountValue: 20,
                minOrderAmount: 150,
                startDate: new Date(),
                endDate: nextMonth,
                isActive: true,
            },
            {
                title: 'Summer Special',
                description: '15% off on all restaurants!',
                code: 'SUMMER15',
                discountType: 'PERCENTAGE',
                discountValue: 15,
                minOrderAmount: 100,
                maxDiscount: 75,
                startDate: new Date(),
                endDate: nextMonth,
                isActive: true,
            },
        ],
    });

    console.log('✅ Seed completed successfully!');
    console.log('');
    console.log('📧 Test Users:');
    console.log('  Admin: admin@biteback.com / Admin123!');
    console.log('  Owner: owner@restaurant.com / Owner123!');
    console.log('  User: user@test.com / User123!');
}

main()
    .catch((e) => {
        console.error('❌ Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
