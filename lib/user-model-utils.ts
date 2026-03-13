/**
 * User Model Utilities
 *
 * Helper functions to work with the separate user models (Admin, Vendor, Customer)
 */

import Admin from "../models/Admin";
import Vendor from "../models/Vendor";
import Customer from "../models/Customer";

export type UserType = "admin" | "vendor" | "customer";

/**
 * Get the appropriate model based on user type
 */
export function getUserModel(userType: UserType) {
  switch (userType) {
    case "admin":
      return Admin;
    case "vendor":
      return Vendor;
    case "customer":
      return Customer;
    default:
      throw new Error(`Invalid user type: ${userType}`);
  }
}

/**
 * Find a user by email across all user types
 */
export async function findUserByEmail(email: string) {
  // Try to find in each collection
  const admin = await Admin.findOne({ email }).select("+password");
  if (admin) {
    return { user: admin, userType: "admin" as UserType };
  }

  const vendor = await Vendor.findOne({ email }).select("+password");
  if (vendor) {
    return { user: vendor, userType: "vendor" as UserType };
  }

  const customer = await Customer.findOne({ email }).select("+password");
  if (customer) {
    return { user: customer, userType: "customer" as UserType };
  }

  return null;
}

/**
 * Find a user by Google ID across all user types
 */
export async function findUserByGoogleId(googleId: string) {
  // Try to find in each collection
  const admin = await Admin.findOne({ googleId });
  if (admin) {
    return { user: admin, userType: "admin" as UserType };
  }

  const vendor = await Vendor.findOne({ googleId });
  if (vendor) {
    return { user: vendor, userType: "vendor" as UserType };
  }

  const customer = await Customer.findOne({ googleId });
  if (customer) {
    return { user: customer, userType: "customer" as UserType };
  }

  return null;
}

/**
 * Find a user by ID and type
 * Note: Models are configured with toJSON: { virtuals: true }, so userType will be included
 * @param includeRefreshToken - Whether to include the refreshToken field (needed for token validation)
 */
export async function findUserById(
  userId: string,
  userType: UserType,
  includeRefreshToken: boolean = false,
) {
  const Model = getUserModel(userType);
  const query = Model.findById(userId);

  if (includeRefreshToken) {
    query.select("+refreshToken");
  }

  return await query;
}

/**
 * Find a user by phone number across all user types
 */
export async function findUserByPhone(phone: string) {
  // Try to find in each collection
  const admin = await Admin.findOne({ phone }).select("+password");
  if (admin) {
    return { user: admin, userType: "admin" as UserType };
  }

  const vendor = await Vendor.findOne({ phone }).select("+password");
  if (vendor) {
    return { user: vendor, userType: "vendor" as UserType };
  }

  const customer = await Customer.findOne({ phone }).select("+password");
  if (customer) {
    return { user: customer, userType: "customer" as UserType };
  }

  return null;
}

/**
 * Check if an email already exists in any user collection
 */
export async function emailExists(email: string): Promise<boolean> {
  const adminExists = await Admin.findOne({ email });
  if (adminExists) return true;

  const vendorExists = await Vendor.findOne({ email });
  if (vendorExists) return true;

  const customerExists = await Customer.findOne({ email });
  if (customerExists) return true;

  return false;
}

/**
 * Check if a phone number already exists in any user collection
 * @param phone - Phone number to check
 * @param excludeUserId - Optional user ID to exclude from the check (for current user updates)
 */
export async function phoneExists(
  phone: string,
  excludeUserId?: string,
): Promise<boolean> {
  const adminExists = await Admin.findOne({
    phone,
    ...(excludeUserId && { _id: { $ne: excludeUserId } }),
  });
  if (adminExists) return true;

  const vendorExists = await Vendor.findOne({
    phone,
    ...(excludeUserId && { _id: { $ne: excludeUserId } }),
  });
  if (vendorExists) return true;

  const customerExists = await Customer.findOne({
    phone,
    ...(excludeUserId && { _id: { $ne: excludeUserId } }),
  });
  if (customerExists) return true;

  return false;
}

/**
 * Create a new user in the appropriate collection
 */
export async function createUser(userData: any, userType: UserType) {
  const Model = getUserModel(userType);
  return await Model.create(userData);
}

/**
 * Update a user in the appropriate collection
 */
export async function updateUser(
  userId: string,
  userType: UserType,
  updateData: any,
) {
  const Model = getUserModel(userType);
  return await Model.findByIdAndUpdate(userId, updateData, { new: true });
}

/**
 * Delete a user from the appropriate collection
 */
export async function deleteUser(userId: string, userType: UserType) {
  const Model = getUserModel(userType);
  return await Model.findByIdAndDelete(userId);
}
