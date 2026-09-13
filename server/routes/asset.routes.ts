import { Router, Request, Response, NextFunction } from 'express';
import { AssetService } from '../services/asset.service.ts';
import { ApiResponse } from '../utils/response.ts';

const router = Router();

// GET /api/assets
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assets = await AssetService.listAll();
    return ApiResponse.success(res, { assets });
  } catch (err) {
    next(err);
  }
});

// GET /api/assets/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const asset = await AssetService.getById(req.params.id);
    return ApiResponse.success(res, { asset });
  } catch (err) {
    next(err);
  }
});

export const assetRoutes = router;
