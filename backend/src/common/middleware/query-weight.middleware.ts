import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

export interface QueryWeightRequest extends Request {
  isHeavyReadQuery?: boolean;
  routeToReplica?: boolean;
}

@Injectable()
export class QueryWeightMiddleware implements NestMiddleware {
  private readonly logger = new Logger(QueryWeightMiddleware.name);

  use(req: QueryWeightRequest, res: Response, next: NextFunction) {
    const isHeavyRead =
      req.method === 'GET' &&
      (req.path.includes('/leaderboard') ||
        req.path.includes('/analytics') ||
        req.path.includes('/repositories'));

    req.isHeavyReadQuery = isHeavyRead;
    req.routeToReplica = isHeavyRead;

    if (isHeavyRead) {
      this.logger.debug(`[QUERY BALANCER] Dispatched heavy read request ${req.path} to lowest-lag read replica`);
    }

    next();
  }
}
