import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserStatus, StaffType } from '@prisma/client';
import { UsersService } from './users.service';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { AdminSetPasswordDto } from '../auth/dto/password.dto';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @Authenticated('users.view')
  @ApiOperation({ summary: 'List all users' })
  async findAll(
    @CurrentUser() user: { clinicId?: string },
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.usersService.findAll({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      search,
      status,
      clinicId: requireClinicId(user),
    });
  }

  @Get('me')
  @Authenticated()
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@CurrentUser('sub') userId: string) {
    return this.usersService.findById(userId);
  }

  @Get(':id')
  @Authenticated('users.view')
  @ApiOperation({ summary: 'Get user by ID' })
  async findById(@Param('id') id: string, @CurrentUser() user: { clinicId?: string }) {
    return this.usersService.findByIdInClinic(id, requireClinicId(user));
  }

  @Post()
  @Authenticated('users.create')
  @ApiOperation({ summary: 'Create new user' })
  async create(
    @CurrentUser() user: { clinicId?: string },
    @Body() body: {
      email: string;
      password: string;
      name: string;
      username?: string;
      mobile?: string;
      staffType?: string;
      roleIds?: string[];
      staffId?: string;
      clinicId?: string; // ignored if present
    },
  ) {
    const { clinicId: _ignored, ...rest } = body;
    return this.usersService.create({ ...rest, clinicId: requireClinicId(user) });
  }

  @Patch(':id')
  @Authenticated('users.edit')
  @ApiOperation({ summary: 'Update user' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: { clinicId?: string },
    @Body() body: {
      name?: string;
      mobile?: string;
      email?: string;
      username?: string;
      staffType?: StaffType;
      status?: UserStatus;
    },
  ) {
    return this.usersService.update(id, body, requireClinicId(user));
  }

  @Post(':id/reset-password')
  @Authenticated('users.edit')
  @ApiOperation({ summary: 'Admin set a new password for a user' })
  async resetPassword(
    @Param('id') id: string,
    @Body() body: AdminSetPasswordDto,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.usersService.setPassword(id, body.newPassword, user.sub, requireClinicId(user));
  }

  @Delete(':id')
  @Authenticated('users.disable')
  @ApiOperation({ summary: 'Disable user (soft delete)' })
  async disable(@Param('id') id: string, @CurrentUser() user: { clinicId?: string }) {
    await this.usersService.disable(id, requireClinicId(user));
    return { message: 'User disabled' };
  }

  @Post(':id/roles')
  @Authenticated('users.edit')
  @ApiOperation({ summary: 'Assign roles to user' })
  async assignRoles(
    @Param('id') id: string,
    @Body() body: { roleIds: string[] },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.usersService.assignRoles(id, body.roleIds, user.sub, requireClinicId(user));
  }

  @Delete(':id/roles/:roleId')
  @Authenticated('users.edit')
  @ApiOperation({ summary: 'Remove role from user' })
  async removeRole(
    @Param('id') id: string,
    @Param('roleId') roleId: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    await this.usersService.removeRole(id, roleId, user.sub, requireClinicId(user));
    return { message: 'Role removed' };
  }

  @Post(':id/permissions')
  @Authenticated('users.edit')
  @ApiOperation({ summary: 'Set explicit permission for user' })
  async setPermission(
    @Param('id') id: string,
    @Body() body: { permissionId: string; granted: boolean },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.usersService.setPermission(
      id,
      body.permissionId,
      body.granted,
      user.sub,
      requireClinicId(user),
    );
  }

  @Get(':id/access-profile')
  @Authenticated('users.view')
  @ApiOperation({ summary: 'Get user role defaults, explicit overrides, and effective permissions' })
  async getAccessProfile(
    @Param('id') id: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.usersService.getAccessProfile(id, requireClinicId(user));
  }

  @Put(':id/permissions')
  @Authenticated('permissions.manage')
  @ApiOperation({ summary: 'Bulk save user roles and effective permission overrides' })
  async saveAccessProfile(
    @Param('id') id: string,
    @Body() body: { roleIds?: string[]; effectivePermissionIds: string[] },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.usersService.saveAccessProfile(
      id,
      body,
      user.sub,
      requireClinicId(user),
    );
  }

  @Delete(':id/permissions/:permissionId')
  @Authenticated('users.edit')
  @ApiOperation({ summary: 'Remove explicit permission from user' })
  async removePermission(
    @Param('id') id: string,
    @Param('permissionId') permissionId: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    await this.usersService.removePermission(id, permissionId, user.sub, requireClinicId(user));
    return { message: 'Permission removed' };
  }
}
