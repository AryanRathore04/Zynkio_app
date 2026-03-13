import mongoose, { Schema, Document, Model } from "mongoose";

export interface IMessage extends Document {
  _id: mongoose.Types.ObjectId;
  chatRoomId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  senderRole: "customer" | "vendor";
  content: string;
  readBy: mongoose.Types.ObjectId[];
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    chatRoomId: {
      type: Schema.Types.ObjectId,
      ref: "ChatRoom",
      required: true,
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    senderRole: {
      type: String,
      enum: ["customer", "vendor"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000, // Prevent spam
    },
    readBy: [
      {
        type: Schema.Types.ObjectId,
      },
    ],
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Index for efficient message queries
MessageSchema.index({ chatRoomId: 1, createdAt: -1 });
MessageSchema.index({ chatRoomId: 1, senderId: 1 });

// Sanitize message content before saving
MessageSchema.pre("save", function (next) {
  if (this.isModified("content")) {
    // Remove any potential contact information patterns
    // This is a basic sanitization - enhance as needed
    this.content = this.content
      .replace(/\b\d{10}\b/g, "[REDACTED]") // Phone numbers
      .replace(
        /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
        "[REDACTED]",
      ) // Emails
      .replace(/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, "[REDACTED]"); // Phone with separators
  }
  next();
});

// Messages are immutable (can be soft-deleted but not edited)
MessageSchema.pre("findOneAndUpdate", function (next) {
  const update = this.getUpdate() as any;
  if (update.$set && update.$set.content) {
    next(new Error("Messages cannot be edited"));
  }
  next();
});

const Message: Model<IMessage> =
  mongoose.models.Message || mongoose.model<IMessage>("Message", MessageSchema);

export default Message;
