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
} from '@nestjs/common';
import { ProjectService } from './project.service';
import { CreateProjectDto, UpdateProjectDto } from '@libs/shared-dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';

const PROJECT_MANAGER_ROLES = ['SUPERADMIN', 'ADMIN', 'MANAGER'];

@Controller('api/projects')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Get()
  async findAll(@Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.projectService.findAll(tenantId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.projectService.findOne(id, tenantId);
  }

  @Post()
  @Roles(...PROJECT_MANAGER_ROLES)
    async create(@Body() dto: CreateProjectDto, @Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.projectService.create(dto, tenantId);
  }

  @Put(':id')
  @Roles(...PROJECT_MANAGER_ROLES)
    async update(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @Req() req: any
  ) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.projectService.update(id, dto, tenantId);
  }

  @Delete(':id')
  @Roles(...PROJECT_MANAGER_ROLES)
    async delete(@Param('id') id: string, @Req() req: any) {
    const tenantId = req.user?.tenantId || req.tenantId;
    return this.projectService.delete(id, tenantId);
  }
}
