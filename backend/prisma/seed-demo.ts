import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();

const demoEvents = [
  { eventCode: 'DEMO-CON-01', name: 'Moonlight Sessions', venue: 'Phoenix Marketcity, Mumbai', category: 'concert', day: 7, price: 349900, seats: 180 },
  { eventCode: 'DEMO-CON-02', name: 'Indie Waves Festival', venue: 'JLN Stadium, New Delhi', category: 'concert', day: 14, price: 189900, seats: 5 },
  { eventCode: 'DEMO-CON-03', name: 'Raga & Rhythm Live', venue: 'Shanmukhananda Hall, Mumbai', category: 'concert', day: 28, price: 125000, seats: 420 },
  { eventCode: 'DEMO-CONF-01', name: 'Product Builders Summit', venue: 'BIEC, Bengaluru', category: 'conference', day: 21, price: 799900, seats: 260 },
  { eventCode: 'DEMO-CONF-02', name: 'Future of Fintech India', venue: 'Jio World Convention Centre, Mumbai', category: 'conference', day: 35, price: 549900, seats: 140 },
  { eventCode: 'DEMO-CONF-03', name: 'Design Systems Forum', venue: 'HITEX, Hyderabad', category: 'conference', day: 49, price: 299900, seats: 90 },
  { eventCode: 'DEMO-SPORT-01', name: 'Bengaluru FC vs Kerala Blasters', venue: 'Sree Kanteerava Stadium, Bengaluru', category: 'sports', day: 10, price: 89900, seats: 1200 },
  { eventCode: 'DEMO-SPORT-02', name: 'Mumbai City Night Run', venue: 'Bandra Kurla Complex, Mumbai', category: 'sports', day: 42, price: 25000, seats: 650 },
  { eventCode: 'DEMO-SPORT-03', name: 'Pro Kabaddi: Jaipur vs Pune', venue: 'Sawai Mansingh Indoor Stadium, Jaipur', category: 'sports', day: 63, price: 65000, seats: 0 },
  { eventCode: 'DEMO-THEATRE-01', name: 'The Great Indian Detective', venue: 'NCPA, Mumbai', category: 'theatre', day: 17, price: 149900, seats: 72 },
  { eventCode: 'DEMO-THEATRE-02', name: 'A Midsummer Night’s Dream', venue: 'Rangashankara, Bengaluru', category: 'theatre', day: 56, price: 95000, seats: 48 },
  { eventCode: 'DEMO-THEATRE-03', name: 'Stories from the Deccan', venue: 'Ravindra Bharathi, Hyderabad', category: 'theatre', day: 82, price: 55000, seats: 110 },
] as const;

async function seedDemo(): Promise<void> {
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) {
    throw new Error('DEMO_USER_PASSWORD must be set in the environment to seed the demo user');
  }
  if (password.length < 6) {
    throw new Error('DEMO_USER_PASSWORD must be at least 6 characters');
  }

  const baseDate = new Date();
  baseDate.setUTCHours(19, 0, 0, 0);
  const demoPasswordHash = await bcrypt.hash(password, 10);

  for (const event of demoEvents) {
    const dateTime = new Date(baseDate);
    dateTime.setUTCDate(dateTime.getUTCDate() + event.day);
    const { day: _day, price, seats, ...details } = event;
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {
        ...details,
        dateTime,
        ticketPriceMinor: price,
        seatsAvailable: seats,
      },
      create: {
        ...details,
        dateTime,
        ticketPriceMinor: price,
        seatsAvailable: seats,
      },
    });
  }

  await prisma.user.upsert({
    where: { email: 'demo.user@stagepass.local' },
    update: { name: 'StagePass Demo User', role: 'USER' },
    create: {
      name: 'StagePass Demo User',
      email: 'demo.user@stagepass.local',
      passwordHash: demoPasswordHash,
      role: 'USER',
    },
  });

  console.log(`Seeded ${demoEvents.length} demo events and demo.user@stagepass.local`);
}

seedDemo()
  .catch((error: unknown) => {
    console.error('Demo seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
