import {
    Controller, Get, Post, Body, Param,
    UseGuards, Request
} from '@nestjs/common'
import { MaterialsService } from './materials.service'
import { CreateMaterialDto } from './dto/create-material.dto'
import { ActionDto } from './dto/action.dto'
import { AuthGuard } from '@nestjs/passport'

@Controller('materials')
@UseGuards(AuthGuard('jwt'))
export class MaterialsController {
    constructor(private materialsService: MaterialsService) { }

    @Post()
    create(@Body() dto: CreateMaterialDto, @Request() req) {
        return this.materialsService.create(dto, req.user.id)
    }

    @Get()
    findAll(@Request() req) {
        return this.materialsService.findAll(req.user.id, req.user.role)
    }

    @Get('inbox')
    getInbox(@Request() req) {
        return this.materialsService.getInbox(req.user.id, req.user.role)
    }

    @Get('stats')
    getStats(@Request() req) {
        return this.materialsService.getStats(req.user.id, req.user.role)
    }
    @Get('kpi')
    @UseGuards(AuthGuard('jwt'))
    getKPIReport() {
        return this.materialsService.getKPIReport()
    }

    @Get('tat-report')
    @UseGuards(AuthGuard('jwt'))
    getTATReport() {
        return this.materialsService.getTATReport()
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.materialsService.findOne(id)
    }
    

    @Post(':id/action')
    takeAction(
        @Param('id') id: string,
        @Body() dto: ActionDto,
        @Request() req
    ) {
        return this.materialsService.takeAction(id, dto, req.user.id, req.user.role)
    }

    @Post(':id/comment')
    addComment(
        @Param('id') id: string,
        @Body('text') text: string,
        @Request() req
    ) {
        return this.materialsService.addComment(id, text, req.user.id)
    }
}