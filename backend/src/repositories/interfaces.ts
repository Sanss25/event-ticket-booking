export type UserRole = 'USER' | 'ADMIN';
export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(data: CreateUserInput): Promise<UserRecord>;
}

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPriceMinor: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceMinor: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  minPrice?: number;
  maxPrice?: number;
  page: number;
  limit: number;
}

export interface EventPageData {
  items: EventRecord[];
  total: number;
}

export interface IEventRepository {
  create(data: CreateEventInput): Promise<EventRecord>;
  findById(id: string): Promise<EventRecord | null>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  findUpcoming(now: Date, page: number, limit: number): Promise<EventPageData>;
  search(filters: EventSearchFilters): Promise<EventPageData>;
  update(id: string, data: UpdateEventInput): Promise<EventRecord>;
  delete(id: string): Promise<void>;
  addSeats(id: string, seats: number): Promise<EventRecord>;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceMinor: number;
  bookedAt: Date;
  status: string;
}

export interface BookingWithEventRecord extends BookingRecord {
  event: EventRecord;
}

export interface CreateBookingAtomicParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingAtomicParams {
  userId: string;
  bookingId: string;
  now: Date;
}

export interface IBookingRepository {
  createBookingAtomic(params: CreateBookingAtomicParams): Promise<BookingWithEventRecord>;
  findByUserId(userId: string): Promise<BookingWithEventRecord[]>;
  cancelBookingAtomic(params: CancelBookingAtomicParams): Promise<BookingWithEventRecord>;
}
