import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { multerAudioOptions } from '../../common/upload/multer-options';
import { SoapNoteService } from './soap-note.service';
import type { SaveSoapNoteInput } from './soap-note.service';

@ApiTags('Therapy')
@ApiBearerAuth()
@Controller('therapy')
export class SoapNoteController {
  constructor(private soapNoteService: SoapNoteService) {}

  @Get('sessions/:sessionId/soap-workspace')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'Get auto-filled header, template, goals, and SOAP notes for a session' })
  async getSessionSoapWorkspace(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapNoteService.getSessionSoapWorkspace(sessionId, requireClinicId(user));
  }

  @Post('sessions/:sessionId/soap-notes')
  @Authenticated('therapy.note.create')
  @ApiOperation({ summary: 'Create or update a draft/in-review structured SOAP note for a session' })
  async saveStructuredNote(
    @Param('sessionId') sessionId: string,
    @Body() body: SaveSoapNoteInput,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapNoteService.saveStructuredNote(
      sessionId,
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  @Get('soap-notes/:noteId')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'Get structured SOAP note with calculated goal comparisons, audit logs, and addendums' })
  async getNoteWithDetails(
    @Param('noteId') noteId: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapNoteService.getNoteWithDetails(noteId, requireClinicId(user));
  }

  @Patch('soap-notes/:noteId')
  @Authenticated('therapy.note.edit')
  @ApiOperation({ summary: 'Update a draft or in-review structured SOAP note (blocked if signed & locked)' })
  async updateStructuredNote(
    @Param('noteId') noteId: string,
    @Body() body: SaveSoapNoteInput & { sessionId: string },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    const clinicId = requireClinicId(user);
    const existing = await this.soapNoteService.getNoteWithDetails(noteId, clinicId);
    return this.soapNoteService.saveStructuredNote(
      existing.sessionId,
      clinicId,
      { ...body, noteId },
      user.sub,
    );
  }

  @Post('soap-notes/:noteId/sign')
  @Authenticated('therapy.note.edit')
  @ApiOperation({ summary: 'Doctor signs and locks a structured SOAP note (immutable afterwards)' })
  async signAndLockNote(
    @Param('noteId') noteId: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapNoteService.signAndLockNote(noteId, requireClinicId(user), user.sub);
  }

  @Post('soap-notes/:noteId/addendum')
  @Authenticated('therapy.note.edit')
  @ApiOperation({ summary: 'Add a dated addendum with reason to a signed & locked SOAP note' })
  async addAddendum(
    @Param('noteId') noteId: string,
    @Body() body: { reason: string; content: string },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapNoteService.addAddendum(noteId, requireClinicId(user), body, user.sub);
  }

  @Post('sessions/:sessionId/soap-draft-from-text')
  @Authenticated('ai.transcribe')
  @ApiOperation({ summary: 'Generate a structured AI draft SOAP note from dictated/typed text' })
  async generateDraftFromText(
    @Param('sessionId') sessionId: string,
    @Body() body: { text: string; templateId?: string | null; noteId?: string },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapNoteService.generateAiSoapDraftFromText(
      sessionId,
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  @Post('sessions/:sessionId/soap-draft-from-audio')
  @Authenticated('ai.transcribe')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Transcribe audio (Tamil/English) and extract a structured AI draft SOAP note' })
  @UseInterceptors(FileInterceptor('file', multerAudioOptions()))
  async generateDraftFromAudio(
    @Param('sessionId') sessionId: string,
    @UploadedFile() file: Express.Multer.File,
    @Query('languageCode') languageCode: string | undefined,
    @Query('templateId') templateId: string | undefined,
    @Query('noteId') noteId: string | undefined,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    if (!file) throw new BadRequestException('Audio file is required');
    return this.soapNoteService.generateAiSoapDraftFromAudio(
      sessionId,
      requireClinicId(user),
      {
        buffer: file.buffer,
        mimeType: file.mimetype,
        fileName: file.originalname,
        languageCode,
        templateId,
        noteId,
      },
      user.sub,
    );
  }
}
