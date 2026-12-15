import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { UserService } from './user.service';
import { InviteUserDto, UpdateUserRoleDto } from '@libs/shared-dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';

const ADMIN_ROLES = ['SUPERADMIN', 'ADMIN'];

@Controller('api/users')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  async findAll(@Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.userService.findAll(tenantId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.userService.findOne(id, tenantId);
  }

  @Post()
  @Roles(...ADMIN_ROLES)
  async invite(@Body() dto: InviteUserDto, @Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.userService.invite(dto, tenantId);
  }

  @Put(':id/role')
  @Roles(...ADMIN_ROLES)
  async updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @Req() req: any
  ) {
    // Only a SUPERADMIN may grant the SUPERADMIN role.
    if (dto.role === 'SUPERADMIN' && req.user?.role !== 'SUPERADMIN') {
      throw new ForbiddenException('Only a SUPERADMIN can grant the SUPERADMIN role');
    }
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.userService.updateRole(id, dto, tenantId);
  }

  @Delete(':id')
  @Roles(...ADMIN_ROLES)
  async delete(@Param('id') id: string, @Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.userService.delete(id, tenantId);
  }
}
