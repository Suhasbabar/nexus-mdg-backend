import {
  Controller, Get, Patch, Delete,
  Param, Body, UseGuards, Request,Post, ForbiddenException
} from '@nestjs/common'
import { UsersService } from './users.service'
import { AuthGuard } from '@nestjs/passport'
import { Role } from '@prisma/client'

@Controller('users')
@UseGuards(AuthGuard('jwt'))
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  findAll(@Request() req) {
    if (req.user.role !== Role.ADMIN) {
      throw new ForbiddenException('Admin only')
    }
    return this.usersService.findAll()
  }

  @Post('create')
  async createUser(@Body() data: any, @Request() req) {
    if (req.user.role !== Role.ADMIN) {
      throw new ForbiddenException('Admin only')
    }
    return this.usersService.create(data)
  }

  @Get('stats')
  getStats(@Request() req) {
    if (req.user.role !== Role.ADMIN) {
      throw new ForbiddenException('Admin only')
    }
    return this.usersService.getUserStats()
  }

  @Patch(':id')
  updateUser(
    @Param('id') id: string,
    @Body() data: any,
    @Request() req
  ) {
    if (req.user.role !== Role.ADMIN) {
      throw new ForbiddenException('Admin only')
    }
    return this.usersService.updateUser(id, data)
  }

  @Delete(':id')
  deleteUser(@Param('id') id: string, @Request() req) {
    if (req.user.role !== Role.ADMIN) {
      throw new ForbiddenException('Admin only')
    }
    if (req.user.id === id) {
      throw new ForbiddenException('Cannot deactivate yourself')
    }
    return this.usersService.deleteUser(id)
  }

  

}