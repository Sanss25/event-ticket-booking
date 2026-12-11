export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPriceMinor: number;
  seatsAvailable: number;
}

export interface EventsResponse {
  items: EventItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceMinor: number;
  bookedAt: string;
  status: 'CONFIRMED' | 'CANCELLED' | string;
  event: EventItem;
}

export interface EventForm {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}
