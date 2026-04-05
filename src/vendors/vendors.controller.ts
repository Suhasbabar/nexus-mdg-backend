import {
  Controller, Get, Post, Body, Param,
  UseGuards, Request
} from '@nestjs/common'
import { VendorsService } from './vendors.service'
import { CreateVendorDto } from './dto/create-vendor.dto'
import { VendorActionDto } from './dto/vendor-action.dto'
import { VendorSubmitDto } from './dto/vendor-submit.dto'
import { AuthGuard } from '@nestjs/passport'

@Controller('vendors')
export class VendorsController {
  constructor(private vendorsService: VendorsService) {}

  // Protected routes
  @Post()
  @UseGuards(AuthGuard('jwt'))
  create(@Body() dto: CreateVendorDto) {
    return this.vendorsService.create(dto)
  }

  @Get()
  @UseGuards(AuthGuard('jwt'))
  findAll(@Request() req) {
    return this.vendorsService.findAll(req.user.role)
  }

  @Get('stats')
  @UseGuards(AuthGuard('jwt'))
  getStats() {
    return this.vendorsService.getStats()
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'))
  findOne(@Param('id') id: string) {
    return this.vendorsService.findOne(id)
  }

  @Post(':id/review')
  @UseGuards(AuthGuard('jwt'))
  reviewVendorData(@Param('id') id: string) {
    return this.vendorsService.reviewVendorData(id)
  }

  @Post(':id/action')
  @UseGuards(AuthGuard('jwt'))
  takeAction(
    @Param('id') id: string,
    @Body() dto: VendorActionDto,
    @Request() req
  ) {
    return this.vendorsService.takeAction(id, dto, req.user.role)
  }

  @Post(':id/cfo-approval')
  @UseGuards(AuthGuard('jwt'))
  cfoApproval(
    @Param('id') id: string,
    @Body() dto: VendorActionDto,
  ) {
    return this.vendorsService.cfoApproval(id, dto)
  }

  // Public routes (no auth — vendor portal)
  @Get('portal/:token')
  getByToken(@Param('token') token: string) {
    return this.vendorsService.findByToken(token)
  }

  @Post('portal/:token/submit')
  vendorPortalSubmit(
    @Param('token') token: string,
    @Body() dto: VendorSubmitDto
  ) {
    return this.vendorsService.vendorPortalSubmit(token, dto)
  }
}