const { Schema, model } = require('mongoose');

const { ObjectId } = Schema.Types;

const citySchema = new Schema({
  name: { type: String, required: true, unique: true },
  state: { type: String, required: true },
  lat: Number,
  lng: Number,
  stops: { type: [String], default: [] },
});

const routeSchema = new Schema(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    durationMin: { type: Number, required: true },
    active: { type: Boolean, default: true },
    // Added by the app itself when somebody first searched for this pair of cities.
    auto: { type: Boolean, default: false },
  },
  { timestamps: true },
);
routeSchema.index({ from: 1, to: 1 }, { unique: true });

const busSchema = new Schema(
  {
    operator: { type: String, required: true },
    number: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['sleeper', 'seater', 'semi'], required: true },
    ac: { type: Boolean, default: true },
    amenities: { type: [String], default: [] },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

/** The timetable: this bus leaves on this route at this time on these days. */
const scheduleSchema = new Schema(
  {
    route: { type: ObjectId, ref: 'Route', required: true, index: true },
    bus: { type: ObjectId, ref: 'Bus', required: true },
    departureTime: { type: String, required: true },
    fare: { type: Number, required: true },
    days: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

/** One real departure on one date. Created from the timetable when needed. */
const tripSchema = new Schema(
  {
    schedule: { type: ObjectId, ref: 'Schedule', required: true },
    route: { type: ObjectId, ref: 'Route', required: true, index: true },
    bus: { type: ObjectId, ref: 'Bus', required: true },
    date: { type: String, required: true },
    departureAt: { type: Date, required: true },
    arrivalAt: { type: Date, required: true },
    fare: { type: Number, required: true },
    status: { type: String, enum: ['scheduled', 'delayed', 'cancelled'], default: 'scheduled' },
    delayMinutes: { type: Number, default: 0 },
    note: { type: String, default: '' },
  },
  { timestamps: true },
);
tripSchema.index({ schedule: 1, date: 1 }, { unique: true });
tripSchema.index({ date: 1 });

/**
 * One document per taken seat. The unique index is what makes double booking
 * impossible: when two people press the button together, the second insert fails.
 */
const seatSchema = new Schema({
  trip: { type: ObjectId, ref: 'Trip', required: true },
  seat: { type: String, required: true },
  booking: { type: ObjectId, ref: 'Booking', required: true, index: true },
  gender: String,
  // Set while a seat is only held for payment. MongoDB deletes it after this time.
  expiresAt: { type: Date, default: null },
});
seatSchema.index({ trip: 1, seat: 1 }, { unique: true });
seatSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const bookingSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true },
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    trip: { type: ObjectId, ref: 'Trip', required: true, index: true },
    passengers: [
      {
        _id: false,
        seat: String,
        name: String,
        age: Number,
        gender: { type: String, enum: ['male', 'female', 'other'] },
        price: Number,
      },
    ],
    boarding: { type: String, required: true },
    dropping: { type: String, required: true },
    contact: { email: String, phone: String },
    fare: Number,
    tax: Number,
    total: Number,
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'expired'],
      default: 'pending',
    },
    holdUntil: Date,
    payment: { method: String, reference: String, paidAt: Date },
    cancelledAt: Date,
    cancelReason: String,
    refund: { type: Number, default: 0 },
  },
  { timestamps: true },
);

module.exports = {
  City: model('City', citySchema),
  Route: model('Route', routeSchema),
  Bus: model('Bus', busSchema),
  Schedule: model('Schedule', scheduleSchema),
  Trip: model('Trip', tripSchema),
  SeatReservation: model('SeatReservation', seatSchema),
  Booking: model('Booking', bookingSchema),
};
