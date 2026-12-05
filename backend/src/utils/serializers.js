export const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  profileImage: user.profileImage,
  walletBalance: user.walletBalance,
  referralCode: user.referralCode,
  wishlist: user.wishlist || [],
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
