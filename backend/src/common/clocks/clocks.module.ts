import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HybridLogicalClockService } from './hybrid-logical-clock.service';

@Global()
@Module({
  providers: [
    {
      provide: HybridLogicalClockService,
      inject: [{ token: ConfigService, optional: true }],
      useFactory: (configService?: ConfigService) => {
        const nodeId =
          configService?.get<string>('POD_NAME') ||
          configService?.get<string>('NODE_ID') ||
          process.env.POD_NAME ||
          process.env.NODE_ID ||
          `pod-${process.pid}`;
        return new HybridLogicalClockService(nodeId, 250);
      },
    },
  ],
  exports: [HybridLogicalClockService],
})
export class ClocksModule {}
