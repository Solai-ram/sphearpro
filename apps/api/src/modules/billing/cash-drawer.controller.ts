import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { CashDrawerService, type CashDrawerActor } from './cash-drawer.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';

function toActor(user: {
  sub?: string;
  id?: string;
  clinicId?: string;
  roles?: string[];
  permissions?: string[];
}): CashDrawerActor {
  return {
    sub: user.sub || user.id || '',
    clinicId: requireClinicId(user),
    roles: user.roles || [],
    permissions: user.permissions || [],
  };
}

@ApiTags('Cash Drawer & Shift Handover')
@ApiBearerAuth()
@Controller('billing')
export class CashDrawerController {
  constructor(private cashDrawerService: CashDrawerService) {}

  @Get('cash-drawer/current')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'Get current user active cash drawer session and today summary' })
  async getCurrent(@CurrentUser() user: any) {
    return this.cashDrawerService.getCurrentDrawer(toActor(user));
  }

  @Post('cash-drawer/open')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'Open a new cash drawer shift with opening float' })
  async open(
    @Body() body: { openingFloat?: number; openingNotes?: string; shiftDate?: string },
    @CurrentUser() user: any,
  ) {
    return this.cashDrawerService.openDrawer(toActor(user), body);
  }

  @Post('cash-drawer/:id/submit')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'Submit shift handover with counted cash and denominations' })
  async submit(
    @Param('id') id: string,
    @Body()
    body: {
      countedCash: number;
      denominations?: Record<string, unknown>;
      varianceReason?: string;
      closingNotes?: string;
      handedOverToName?: string;
    },
    @CurrentUser() user: any,
  ) {
    return this.cashDrawerService.submitDrawer(toActor(user), id, body);
  }

  @Post('cash-drawer/:id/verify')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'Admin sign-off: verify or flag variance on a submitted shift handover' })
  async verify(
    @Param('id') id: string,
    @Body() body: { decision: 'VERIFIED' | 'VARIANCE_FLAGGED'; notes?: string },
    @CurrentUser() user: any,
  ) {
    return this.cashDrawerService.verifyDrawer(toActor(user), id, body);
  }

  @Post('cash-drawer/:id/reopen')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'Admin reopen a submitted shift handover for correction' })
  async reopen(
    @Param('id') id: string,
    @Body() body: { reason?: string },
    @CurrentUser() user: any,
  ) {
    return this.cashDrawerService.reopenDrawer(toActor(user), id, body || {});
  }

  @Get('cash-drawer/sessions')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'List cash drawer handover sessions' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'userId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  async listSessions(
    @CurrentUser() user: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('userId') userId?: string,
    @Query('status') status?: string,
  ) {
    return this.cashDrawerService.listSessions(toActor(user), {
      startDate,
      endDate,
      userId,
      status,
    });
  }

  @Get('cash-drawer/sessions/:id')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'Get cash drawer session detail with itemized payments and refunds' })
  async getSession(@Param('id') id: string, @CurrentUser() user: any) {
    return this.cashDrawerService.getSessionDetail(toActor(user), id);
  }

  @Get('reports/user-collection')
  @Authenticated('billing.payment.view')
  @ApiOperation({ summary: 'User-wise collection and cash drawer reconciliation report' })
  @ApiQuery({ name: 'period', required: false, type: String })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'userId', required: false, type: String })
  @ApiQuery({ name: 'method', required: false, type: String })
  @ApiQuery({ name: 'billableType', required: false, type: String })
  async userCollectionReport(
    @CurrentUser() user: any,
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('userId') userId?: string,
    @Query('method') method?: string,
    @Query('billableType') billableType?: string,
  ) {
    return this.cashDrawerService.userCollectionReport(toActor(user), {
      period,
      startDate,
      endDate,
      userId,
      method,
      billableType,
    });
  }
}

