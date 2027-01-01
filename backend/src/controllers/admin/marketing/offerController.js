// Admin Offer Controller: manage product and category offers

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import {
  createAdminOffer,
  deleteAdminOffer,
  listAdminOffers,
  toggleAdminOfferStatus,
} from '../../../services/marketing/offerService.js';

export const getOffers = asyncHandler(async (req, res) => {
  const result = await listAdminOffers({ status: req.query.status });
  res.status(HTTP_STATUS.OK).json({ success: true, ...result });
});

export const createOffer = asyncHandler(async (req, res) => {
  const offer = await createAdminOffer(req.body);
  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: 'Offer created successfully',
    offer,
  });
});

export const toggleOfferStatus = asyncHandler(async (req, res) => {
  const offer = await toggleAdminOfferStatus(req.params.id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: `Offer ${offer.isActive ? 'activated' : 'deactivated'}`,
    offer,
  });
});

export const deleteOffer = asyncHandler(async (req, res) => {
  await deleteAdminOffer(req.params.id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Offer deleted successfully',
  });
});