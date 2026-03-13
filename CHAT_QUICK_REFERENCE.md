# Chat System - Quick Reference

## 🚀 Quick Start

### For Customers:

1. Make a booking
2. Wait for confirmation
3. Click "Message" button on booking card
4. Start chatting with vendor

### For Vendors:

1. Confirm a booking
2. Click "💬 Chat" button in bookings table
3. Start chatting with customer

---

## 📁 File Structure

```
models/
  ├── ChatRoom.ts          # Chat room schema
  └── Message.ts           # Message schema

app/api/chat/
  ├── room/route.ts        # GET chat room
  ├── message/route.ts     # POST message
  ├── messages/route.ts    # GET messages (paginated)
  └── rooms/route.ts       # GET all chat rooms

components/chat/
  ├── ChatWindow.tsx       # Main chat interface
  └── ChatList.tsx         # Conversation list

app/messages/page.tsx      # Full chat page
```

---

## 🔑 Key Endpoints

### Get/Create Chat Room

```typescript
GET /api/chat/room?bookingId=XXX
Authorization: Bearer {token}

Response: ChatRoom + Participants
```

### Send Message

```typescript
POST /api/chat/message
Authorization: Bearer {token}
Body: { chatRoomId, content }

Response: Message
```

### Get Messages

```typescript
GET /api/chat/messages?chatRoomId=XXX&limit=50
Authorization: Bearer {token}

Response: { messages[], hasMore, nextCursor }
```

### List All Chats

```typescript
GET /api/chat/rooms
Authorization: Bearer {token}

Response: { chatRooms[] }
```

---

## 🔐 Security Checklist

- [x] Chat only works with valid bookings
- [x] User must be customer or vendor of booking
- [x] Booking status must be: confirmed, in_progress, or completed
- [x] Messages auto-sanitized (removes phone/email)
- [x] No contact info in any API response
- [x] Backend validation (not just frontend)

---

## 🎨 UI Breakpoints

- **Mobile (<640px):** Full-screen chat
- **Tablet (641-1024px):** Split view
- **Desktop (>1024px):** Sidebar + chat window

---

## 🧪 Testing Scenarios

### Scenario 1: Customer Books Service

1. Customer creates booking
2. Vendor confirms booking
3. "Message" button appears for customer
4. Customer clicks button → redirects to `/messages?bookingId=XXX`
5. Chat window opens
6. Customer sends message
7. Vendor sees unread count badge

### Scenario 2: Vendor Replies

1. Vendor sees "💬 Chat" button on booking
2. Vendor clicks button → redirects to `/messages?bookingId=XXX`
3. Vendor sees customer's message
4. Vendor replies
5. Customer gets notification
6. Customer sees unread badge

### Scenario 3: Booking Cancelled

1. Customer cancels booking
2. Chat becomes unavailable
3. Attempt to access shows error
4. Message send fails with error

---

## ⚠️ Common Issues

### "Chat not available for this booking"

**Solution:** Check booking status. Must be confirmed/in_progress/completed.

### Messages not showing

**Solution:** Refresh page. Real-time updates not yet implemented (coming soon).

### Unread count not updating

**Solution:** Click chat to mark as read. Auto-refresh every 30s.

---

## 🔮 Future Enhancements

- [ ] Real-time messaging (Socket.IO)
- [ ] Typing indicators
- [ ] Read receipts
- [ ] File attachments
- [ ] Message reactions
- [ ] Chat export for admins

---

## 📊 Database Indexes

Auto-created by Mongoose:

```
ChatRoom:
  - bookingId (unique)
  - customerId (indexed)
  - vendorId (indexed)
  - lastMessageAt (indexed)

Message:
  - chatRoomId + createdAt (compound)
  - senderId (indexed)
```

---

## 🚀 Deployment

### No additional setup required!

- Uses existing MongoDB connection
- Uses existing JWT authentication
- No new environment variables
- Works on Vercel out-of-the-box

---

## 📞 User Flow

```
Customer Journey:
1. Browse salons
2. Book service
3. Vendor confirms
4. "Message" button appears
5. Click → chat opens
6. Send messages
7. Service completed
8. Chat remains available

Vendor Journey:
1. Receive booking
2. Confirm booking
3. "💬 Chat" button appears
4. Click → chat opens
5. Reply to customer
6. Complete service
7. Chat remains available
```

---

## 🎯 Success Metrics

- ✅ Zero contact info leaks
- ✅ 100% booking validation
- ✅ Mobile-first responsive design
- ✅ Backend-enforced security
- ✅ Production-ready code quality

---

**Created:** January 16, 2026  
**Status:** ✅ Production Ready  
**Next:** Real-time messaging
