import mongoose, { Schema, Document, Model } from "mongoose";

export interface IChatRoom extends Document {
  _id: mongoose.Types.ObjectId;
  bookingId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  vendorId: mongoose.Types.ObjectId;
  status: "active" | "closed";
  lastMessageAt: Date;
  unreadCount: {
    customer: number;
    vendor: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ChatRoomSchema = new Schema<IChatRoom>(
  {
    // CRITICAL: One chat room per booking
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true, // Ensures one chat per booking
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "closed"],
      default: "active",
      index: true,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true, // For sorting chat rooms by recent activity
    },
    unreadCount: {
      customer: {
        type: Number,
        default: 0,
      },
      vendor: {
        type: Number,
        default: 0,
      },
    },
  },
  {
    timestamps: true,
  },
);

// Compound index for efficient queries
ChatRoomSchema.index({ customerId: 1, status: 1 });
ChatRoomSchema.index({ vendorId: 1, status: 1 });
ChatRoomSchema.index({ bookingId: 1, customerId: 1, vendorId: 1 });

// Prevent duplicate chat rooms for same booking
ChatRoomSchema.pre("save", async function (next) {
  if (this.isNew) {
    const existing = await (this.constructor as Model<IChatRoom>).findOne({
      bookingId: this.bookingId,
    });
    if (existing) {
      throw new Error("Chat room already exists for this booking");
    }
  }
  next();
});

const ChatRoom: Model<IChatRoom> =
  mongoose.models.ChatRoom ||
  mongoose.model<IChatRoom>("ChatRoom", ChatRoomSchema);

export default ChatRoom;
