// Export all models from a single entry point
export { default as Admin } from "./Admin";
export { default as Vendor } from "./Vendor";
export { default as Customer } from "./Customer";
export { default as User } from "./User"; // Keep the old User model for backward compatibility if needed
export { default as Booking } from "./Booking";
export { default as CompanyInfo } from "./CompanyInfo";
export { default as Coupon } from "./Coupon";
export { default as Favorite } from "./Favorite";
export { default as Notification } from "./Notification";
export { default as Order } from "./Order";
export { default as Review } from "./Review";
export { default as Service } from "./Service";
export { default as Staff } from "./Staff";
export { default as Transaction } from "./Transaction";
export { default as VendorVerification } from "./VendorVerification";
export { default as OTP } from "./OTP";
export { default as TestingUser } from "./TestingUser";
export { default as UserActivity } from "./UserActivity";
export { default as UserPreferenceProfile } from "./UserPreferenceProfile";

// Export interfaces
export type { IAdmin } from "./Admin";
export type { IVendor } from "./Vendor";
export type { ICustomer } from "./Customer";
export type { IUser } from "./User";
export type { IOTP } from "./OTP";
export type { ITestingUser } from "./TestingUser";
