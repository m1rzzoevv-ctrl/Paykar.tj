import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdminOnly, type AuthAdmin, CurrentAdmin } from '../auth/auth.decorators.js';
import { PaginationQueryDto } from '../common/pagination.js';
import { Admin, AdminRole } from './admin.entity.js';
import { AdminListDto, CreateAdminDto, UpdateAdminDto } from './admins.dto.js';
import { AdminsService } from './admins.service.js';

@ApiTags('Admin: admins')
@AdminOnly(AdminRole.SUPER_ADMIN)
@Controller('admin/admins')
export class AdminsController {
  constructor(private readonly service: AdminsService) {}

  @Post()
  @ApiOperation({ summary: 'Add an admin (super admin only)' })
  @ApiCreatedResponse({ type: Admin })
  @ApiBadRequestResponse()
  @ApiConflictResponse({ description: 'Username taken' })
  create(@Body() dto: CreateAdminDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List admins' })
  @ApiOkResponse({ type: AdminListDto })
  findAll(@Query() q: PaginationQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an admin' })
  @ApiOkResponse({ type: Admin })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change name, role, password, or block/unblock an admin' })
  @ApiOkResponse({ type: Admin })
  @ApiBadRequestResponse({ description: 'Cannot block yourself or remove the last super admin' })
  @ApiNotFoundResponse()
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAdminDto, @CurrentAdmin() me: AuthAdmin) {
    return this.service.update(id, dto, me.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an admin' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Cannot delete yourself or the last super admin' })
  @ApiNotFoundResponse()
  remove(@Param('id', ParseIntPipe) id: number, @CurrentAdmin() me: AuthAdmin) {
    return this.service.remove(id, me.id);
  }
}
