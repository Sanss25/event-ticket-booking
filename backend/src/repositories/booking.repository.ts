import { PrismaClient } from '@prisma/client';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/app-error';
import {
  BookingWithEventRecord,
  CancelBookingAtomicParams,
  CreateBookingAtomicParams,
  IBookingRepository,
} from './interfaces';

export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createBookingAtomic(
    params: CreateBookingAtomicParams,
  ): Promise<BookingWithEventRecord> {
    const { userId, eventId, tickets, now } = params;

    return this.prisma.$transaction(async (tx) => {
      // Perform the conditional seat decrement first so SQLite acquires a write lock immediately
      // and serializes concurrent booking attempts without overselling.
      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          dateTime: { gt: now },
          seatsAvailable: { gte: tickets },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (updated.count === 0) {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) {
          throw new NotFoundError('Event not found');
        }
        if (event.dateTime <= now) {
          throw new ConflictError('Past events cannot be booked');
        }
        throw new ConflictError('Not enough seats available');
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      const totalPriceMinor = event.ticketPriceMinor * tickets;

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPriceMinor,
          status: 'CONFIRMED',
        },
        include: { event: true },
      });
    });
  }

  async findByUserId(userId: string): Promise<BookingWithEventRecord[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelBookingAtomic(
    params: CancelBookingAtomicParams,
  ): Promise<BookingWithEventRecord> {
    const { userId, bookingId, now } = params;

    return this.prisma.$transaction(async (tx) => {
      const transitioned = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
          event: { dateTime: { gt: now } },
        },
        data: { status: 'CANCELLED' },
      });

      if (transitioned.count === 0) {
        const existing = await tx.booking.findUnique({
          where: { id: bookingId },
          include: { event: true },
        });
        if (!existing) {
          throw new NotFoundError('Booking not found');
        }
        if (existing.userId !== userId) {
          throw new ForbiddenError('You do not have permission to cancel this booking');
        }
        if (existing.status === 'CANCELLED') {
          throw new ConflictError('Booking has already been cancelled');
        }
        throw new ConflictError('Cannot cancel a booking after the event has started');
      }

      const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true },
      });
    });
  }
}
