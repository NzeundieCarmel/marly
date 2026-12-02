import { Module } from '@nestjs/common';
import {
  DiscussionDossierController,
  DiscussionsController,
  MaDiscussionController,
} from './discussion.controller';
import { DiscussionService } from './discussion.service';

@Module({
  controllers: [
    DiscussionsController,
    DiscussionDossierController,
    MaDiscussionController,
  ],
  providers: [DiscussionService],
})
export class DiscussionModule {}
