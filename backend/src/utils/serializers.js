// Serializers: pick public-facing fields for user and admin responses

export const isGoogleOnlyUser = (user) => Boolean(user?.googleId && !user?.passwordHash);

export const stripSensitiveUserFields = (user) => {
  if (!user) return user;
  const plain = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  const isGoogleUser = isGoogleOnlyUser(plain);
  delete plain.passwordHash;
  return { ...plain, isGoogleUser };
};

export const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  profileImage: user.profileImage,
  walletBalance: user.walletBalance,
  referralCode: user.referralCode,
  wishlist: user.wishlist || [],
  isGoogleUser:
    typeof user.isGoogleUser === 'boolean' ? user.isGoogleUser : isGoogleOnlyUser(user),
});

export const sanitizeAdmin = (admin) => ({
  _id: admin._id,
  name: admin.name,
  email: admin.email,
  phone: admin.phone || '',
  profileImage: admin.profileImage || '',
  role: admin.role,
  createdAt: admin.createdAt,
});
