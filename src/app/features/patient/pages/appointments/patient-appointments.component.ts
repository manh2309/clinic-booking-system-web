import { Component, OnInit } from '@angular/core';
import { EMPTY, finalize, switchMap, take } from 'rxjs';
import { clinicInstant } from '../../../../core/utils/clinic-time';
import { Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { NgIf, NgFor, DatePipe, DecimalPipe } from '@angular/common';
import { AppointmentService } from '../../../../core/services/appointment.service';
import { RescheduleDialogComponent } from '../../../../shared/components/reschedule/reschedule-dialog.component';
import { AppointmentResponse, AppointmentStatus } from '../../../../core/models/domain.model';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { LoadingComponent } from '../../../../shared/components/loading/loading.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { StatusChipComponent, StatusType } from '../../../../shared/components/status-chip/status-chip.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-patient-appointments',
  standalone: true,
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatPaginatorModule,
    MatDialogModule,
    MatSnackBarModule,
    NgIf,
    NgFor,
    DatePipe,
    DecimalPipe,
    PageHeaderComponent,
    LoadingComponent,
    EmptyStateComponent,
    StatusChipComponent,
  ],
  template: `
    <div class="patient-appts-page fade-in">
      <app-page-header
        title="Lịch khám bệnh của tôi"
        subtitle="Quản lý và theo dõi trạng thái các cuộc hẹn khám tại ClinicCare"
      ></app-page-header>

      <!-- FILTER TABS -->
      <div class="filter-tabs-bar">
        <button
          type="button"
          class="tab-btn"
          [class.active]="selectedStatusFilter === 'ALL'"
          (click)="setStatusFilter('ALL')"
        >
          <span>Tất cả</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          [class.active]="selectedStatusFilter === 'PENDING'"
          (click)="setStatusFilter('PENDING')"
        >
          <span>Chờ xác nhận</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          [class.active]="selectedStatusFilter === 'CONFIRMED'"
          (click)="setStatusFilter('CONFIRMED')"
        >
          <span>Đã xác nhận</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          [class.active]="selectedStatusFilter === 'COMPLETED'"
          (click)="setStatusFilter('COMPLETED')"
        >
          <span>Hoàn thành</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          [class.active]="selectedStatusFilter === 'CANCELED'"
          (click)="setStatusFilter('CANCELED')"
        >
          <span>Đã hủy</span>
        </button>
        <button type="button" class="tab-btn" [class.active]="selectedStatusFilter === 'EXPIRED'" (click)="setStatusFilter('EXPIRED')">Hết hạn</button>
        <button type="button" class="tab-btn" [class.active]="selectedStatusFilter === 'NO_SHOW'" (click)="setStatusFilter('NO_SHOW')">Vắng mặt</button>
      </div>

      <!-- LOADING -->
      <app-loading *ngIf="isLoading" message="Đang tải danh sách lịch khám..."></app-loading>

      <!-- ERROR STATE -->
      <div class="error-banner" *ngIf="!isLoading && hasError">
        <mat-icon class="err-icon">error_outline</mat-icon>
        <div class="err-text">
          <strong>Không thể tải danh sách lịch khám</strong>
          <p>{{ errorMessage }}</p>
        </div>
        <button mat-stroked-button color="warn" (click)="loadAppointments()">
          <mat-icon>refresh</mat-icon>
          Thử lại
        </button>
      </div>

      <!-- MAIN LIST -->
      <div *ngIf="!isLoading && !hasError">
        <app-empty-state
          *ngIf="filteredAppointments.length === 0"
          icon="calendar_today"
          title="Chưa có lịch khám nào trong danh mục này"
          message="Bạn chưa có lịch hẹn khám nào. Hãy tìm kiếm bác sĩ chuyên khoa và đặt lịch khám ngay hôm nay!"
          actionLabel="Tìm bác sĩ ngay"
          (actionClicked)="goToDoctors()"
        ></app-empty-state>

        <!-- APPOINTMENTS LIST TILES -->
        <div class="appointments-list" *ngIf="filteredAppointments.length > 0">
          <div class="appt-ticket-card" *ngFor="let appt of filteredAppointments">
            <!-- Left Date & Time Block -->
            <div class="ticket-date-block">
              <span class="ticket-month">{{ appt.startAt | date:'MMMM' }}</span>
              <span class="ticket-day">{{ appt.startAt | date:'dd' }}</span>
              <span class="ticket-year">{{ appt.startAt | date:'yyyy' }}</span>
              <div class="ticket-time-badge">
                <mat-icon>schedule</mat-icon>
                <span>{{ appt.startAt | date:'HH:mm' }} - {{ appt.endAt | date:'HH:mm' }}</span>
              </div>
            </div>

            <!-- Middle Info Details -->
            <div class="ticket-details">
              <div class="ticket-meta-top">
                <span class="ticket-code">Mã phiếu: #LK-{{ appt.id }}</span>
                <app-status-chip [status]="mapStatus(appt.status)"></app-status-chip>
              </div>

              <div class="ticket-doctor">
                <div class="doc-icon-wrap">
                  <mat-icon>medical_services</mat-icon>
                </div>
                <div>
                  <h3 class="doc-name">{{ appt.doctorName ?? 'Bác sĩ chuyên khoa #' + appt.doctorId }}</h3>
                  <p class="doc-clinic">Phòng khám ClinicCare — Khoa Khám bệnh</p>
                </div>
              </div>

              <div class="ticket-note" *ngIf="(appt.status === 'PENDING' || appt.status === 'CONFIRMED') && !appt.visit">
                <mat-icon>info</mat-icon>
                <span>Vui lòng đến trước giờ hẹn 15 phút để hoàn tất thủ tục tiếp đón.</span>
              </div>
              <p *ngIf="appt.statusReason">{{ appt.statusReason }}</p>
              <p *ngIf="appt.visit"><strong>{{visitLabel(appt)}}</strong> · Tiếp nhận {{appt.visit.checkedInAt | date:'dd/MM/yyyy HH:mm'}}</p>
            </div>

            <!-- Right Action Block -->
            <div class="ticket-actions">
              <button mat-stroked-button [disabled]="cancelingIds.has(appt.id)" (click)="reschedule(appt)">Lịch sử đổi giờ</button>
              <button
                *ngIf="canCancel(appt)"
                mat-stroked-button
                color="warn"
                (click)="cancelAppointment(appt)"
                [disabled]="cancelingIds.has(appt.id)"
                class="btn-cancel"
              >
                <mat-icon>close</mat-icon>
                <span>Hủy lịch hẹn</span>
              </button>

              <a mat-stroked-button *ngIf="appt.status === 'COMPLETED'" routerLink="/patient/medical-records">Kết quả khám</a>
              <div class="paid-badge" *ngIf="appt.status === 'COMPLETED' && appt.paid">
                <mat-icon>verified</mat-icon>
                <span>Đã thanh toán QR</span>
              </div>
              <button mat-stroked-button *ngIf="paymentEnabled && appt.status === 'COMPLETED' && !appt.paid"
                [disabled]="checkoutPending" (click)="startCheckout(appt)">Thanh toán mã QR</button>
              <button
                *ngIf="appt.status === 'COMPLETED' || appt.status === 'CANCELED'"
                mat-flat-button
                color="primary"
                (click)="goToDoctors()"
                class="btn-rebook"
              >
                <mat-icon>refresh</mat-icon>
                <span>Đặt lại lịch</span>
              </button>
            </div>
          </div>
        </div>

        <div class="paginator-wrap" *ngIf="totalElements > pageSize">
          <mat-paginator
            [length]="totalElements"
            [pageSize]="pageSize"
            [pageIndex]="currentPage"
            (page)="onPageChange($event)"
            showFirstLastButtons
          ></mat-paginator>
        </div>
      </div>

      <!-- POPUP THANH TOÁN MÃ QR VNPAY -->
      <div class="qr-modal-backdrop" *ngIf="qrModal" (click)="closeQrModal()">
        <div class="qr-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="qr-modal-header">
            <div>
              <h2>Thanh toán phí khám qua mã QR</h2>
              <p>Cổng thanh toán VNPAY-QR · Mã phiếu #LK-{{ qrModal.appointmentId }}</p>
            </div>
            <button mat-icon-button type="button" aria-label="Đóng" [disabled]="confirmingPayment" (click)="closeQrModal()">
              <mat-icon>close</mat-icon>
            </button>
          </div>
          <div class="qr-modal-body">
            <div class="qr-box">
              <svg viewBox="0 0 29 29" class="qr-svg" aria-label="Mã QR VNPAY">
                <rect width="29" height="29" fill="#ffffff"/>
                <rect *ngFor="let cell of qrModal.cells" [attr.x]="cell.x + 2" [attr.y]="cell.y + 2" width="1" height="1" fill="#0f172a"/>
              </svg>
              <span class="qr-caption">VNPAY-QR · Quét mã thanh toán</span>
            </div>
            <div class="qr-meta">
              <div class="qr-row"><span>Bác sĩ khám:</span><strong>{{ qrModal.doctorName }}</strong></div>
              <div class="qr-row"><span>Mã giao dịch (vnp_TxnRef):</span><strong>#{{ qrModal.txnRef }}</strong></div>
              <div class="qr-row"><span>Nội dung:</span><span>{{ qrModal.orderInfo }}</span></div>
              <div class="qr-row"><span>Số tiền thanh toán:</span><strong class="qr-amount">{{ qrModal.amountVnd | number }} ₫</strong></div>
              <div class="qr-row"><span>Chữ ký HMAC-SHA512:</span><code>{{ qrModal.shortHash }}</code></div>
            </div>
          </div>
          <div class="qr-modal-footer">
            <button mat-button type="button" [disabled]="confirmingPayment" (click)="closeQrModal()">Đóng</button>
            <button mat-flat-button color="primary" type="button" [disabled]="confirmingPayment" (click)="confirmQrPayment()">
              {{ confirmingPayment ? 'Đang đối soát IPN...' : 'Xác nhận đã quét mã QR' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .patient-appts-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    /* FILTER TABS */
    .filter-tabs-bar {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding-bottom: 4px;
    }

    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #475569;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      white-space: nowrap;

      &:hover {
        background: #f8fafc;
        border-color: #cbd5e1;
      }

      &.active {
        background: #0284c7;
        color: #ffffff;
        border-color: #0284c7;
        box-shadow: 0 4px 12px rgba(2, 132, 199, 0.25);

        .count-pill {
          background: rgba(255, 255, 255, 0.25);
          color: #ffffff;
        }
      }
    }

    .count-pill {
      background: #f1f5f9;
      color: #475569;
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 9999px;
      font-weight: 700;
    }

    /* LIST */
    .appointments-list {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    /* TICKET CARD */
    .appt-ticket-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      display: grid;
      grid-template-columns: 200px minmax(0, 1fr) 210px;
      box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.05);
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 12px 24px -4px rgba(2, 132, 199, 0.12);
        border-color: #7dd3fc;
      }
    }

    /* DATE BLOCK */
    .ticket-date-block {
      background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
      border-right: 1px dashed #bae6fd;
      padding: 24px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    .ticket-month {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      color: #0284c7;
      letter-spacing: 0.05em;
    }

    .ticket-day {
      font-size: 38px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
      margin: 2px 0;
    }

    .ticket-year {
      font-size: 13px;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 12px;
    }

    .ticket-time-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #ffffff;
      padding: 6px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      color: #0284c7;
      box-shadow: 0 2px 6px rgba(2, 132, 199, 0.15);

      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }

    /* DETAILS */
    .ticket-details {
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 12px;
    }

    .ticket-meta-top {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .ticket-code {
      font-size: 12px;
      font-weight: 700;
      color: #64748b;
      background: #f1f5f9;
      padding: 3px 10px;
      border-radius: 6px;
    }

    .ticket-doctor {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .doc-icon-wrap {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: #e0f2fe;
      display: flex;
      align-items: center;
      justify-content: center;

      mat-icon { color: #0284c7; font-size: 24px; width: 24px; height: 24px; }
    }

    .doc-name {
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 2px;
      letter-spacing: -0.02em;
    }

    .doc-clinic {
      font-size: 13px;
      color: #64748b;
      margin: 0;
    }

    .ticket-note {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #0369a1;
      background: #f0f9ff;
      padding: 8px 14px;
      border-radius: 8px;

      mat-icon { font-size: 16px; width: 16px; height: 16px; flex-shrink: 0; }
    }

    /* ACTIONS */
    .ticket-actions {
      padding: 24px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border-left: 1px solid #f1f5f9;
      gap: 10px;
    }

    .ticket-actions button, .ticket-actions a { width:100%; min-height:40px; border-radius:10px; letter-spacing:normal; font-size:13px; white-space:nowrap; }

    .btn-cancel {
      border-radius: 10px;
      font-weight: 600;
      font-size: 13px;
      width: 100%;
    }

    .btn-rebook {
      border-radius: 10px;
      font-weight: 600;
      font-size: 13px;
      width: 100%;
    }

    .paginator-wrap {
      margin-top: 24px;
      display: flex;
      justify-content: center;
    }

    @media (max-width: 900px) {
      .appt-ticket-card {
        grid-template-columns: 1fr;
      }
      .ticket-date-block {
        border-right: none;
        border-bottom: 1px dashed #bae6fd;
      }
      .ticket-actions {
        border-left: none;
        border-top: 1px solid #f1f5f9;
      }
    }

    .error-banner {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 20px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 12px;
      color: #991b1b;
      margin-bottom: 20px;

      .err-icon { color: #ef4444; font-size: 22px; width: 22px; height: 22px; }
      .err-text { flex: 1; p { margin: 2px 0 0; font-size: 12px; color: #b91c1c; } }
    }

    .paid-badge { display:flex; align-items:center; justify-content:center; gap:6px; width:100%; min-height:40px; padding:6px 12px; border-radius:10px; background:#ecfdf5; border:1px solid #a7f3d0; color:#047857; font-size:13px; font-weight:700; }
    .paid-badge mat-icon { font-size:18px; width:18px; height:18px; }
    .qr-modal-backdrop { position:fixed; inset:0; z-index:1080; background:rgba(15,23,42,0.45); display:flex; align-items:center; justify-content:center; padding:16px; }
    .qr-modal { background:#ffffff; border-radius:16px; width:min(680px,100%); box-shadow:0 24px 48px -12px rgba(15,23,42,0.25); border:1px solid #e2e8f0; overflow:hidden; }
    .qr-modal-header { display:flex; justify-content:space-between; align-items:flex-start; padding:18px 24px 14px; border-bottom:1px solid #e2e8f0; }
    .qr-modal-header h2 { margin:0; font-size:18px; color:#0f172a; }
    .qr-modal-header p { margin:4px 0 0; font-size:13px; color:#64748b; }
    .qr-modal-body { display:grid; grid-template-columns:200px 1fr; gap:22px; padding:22px 24px; align-items:center; }
    .qr-box { border:2px solid #0284c7; border-radius:12px; padding:10px; display:flex; flex-direction:column; align-items:center; background:#fff; }
    .qr-svg { width:168px; height:168px; shape-rendering:crispEdges; }
    .qr-caption { font-size:12px; font-weight:700; color:#0369a1; margin-top:6px; text-align:center; }
    .qr-meta { display:flex; flex-direction:column; gap:10px; min-width:0; }
    .qr-row { display:flex; justify-content:space-between; align-items:center; gap:12px; padding-bottom:8px; border-bottom:1px solid #f1f5f9; font-size:13px; color:#475569; }
    .qr-row strong { color:#0f172a; }
    .qr-amount { color:#0284c7 !important; font-size:16px; }
    .qr-row code { background:#f8fafc; border:1px solid #e2e8f0; padding:2px 6px; border-radius:4px; font-size:11.5px; color:#0f172a; overflow:hidden; text-overflow:ellipsis; max-width:210px; }
    .qr-modal-footer { display:flex; justify-content:flex-end; gap:10px; padding:14px 24px; background:#f8fafc; border-top:1px solid #e2e8f0; }
    @media (max-width:640px) { .qr-modal-body { grid-template-columns:1fr; justify-items:center; } .qr-meta { width:100%; } }
  `],
})
export class PatientAppointmentsComponent implements OnInit {
  appointments: AppointmentResponse[] = [];
  filteredAppointments: AppointmentResponse[] = [];
  selectedStatusFilter: 'ALL' | AppointmentStatus = 'ALL';
  isLoading = false;
  hasError = false;
  errorMessage = '';
  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  cancelingIds = new Set<number>();
  private listRequest = 0;
  paymentEnabled = false;
  checkoutPending = false;
  confirmingPayment = false;
  qrModal: {
    appointmentId: number;
    doctorName: string;
    amountVnd: number;
    txnRef: string;
    orderInfo: string;
    shortHash: string;
    cells: { x: number; y: number }[];
  } | null = null;

  constructor(
    private appointmentService: AppointmentService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.appointmentService.paymentAvailability().subscribe({
      next: response => this.paymentEnabled = response.data === true,
      error: () => this.paymentEnabled = false,
    });
    this.loadAppointments();
  }

  startCheckout(appt: AppointmentResponse): void {
    if (!this.paymentEnabled || this.checkoutPending || appt.paid) return;
    this.checkoutPending = true;
    this.appointmentService.sandboxCheckout(appt.id)
      .pipe(finalize(() => this.checkoutPending = false))
      .subscribe({
        next: ({ data }) => {
          if (data.status === 'PAID') {
            appt.paid = true;
            this.snackBar.open('Lịch khám này đã được thanh toán.', 'Đóng', { duration: 3500 });
            this.loadAppointments();
            return;
          }
          if (data.checkoutUrl) {
            const params = new URL(data.checkoutUrl).searchParams;
            const hash = params.get('vnp_SecureHash') ?? '';
            this.qrModal = {
              appointmentId: appt.id,
              doctorName: appt.doctorName ?? ('Bác sĩ #' + appt.doctorId),
              amountVnd: data.amountVnd,
              txnRef: params.get('vnp_TxnRef') ?? String(appt.id),
              orderInfo: params.get('vnp_OrderInfo') ?? ('Phi kham lich ' + appt.id),
              shortHash: hash ? hash.slice(0, 28) + '...' : 'HMAC-SHA512',
              cells: this.buildQrMatrix(data.checkoutUrl),
            };
            return;
          }
          if (data.status === 'EXPIRED') {
            this.snackBar.open('Phiên QR cũ đã quá 15 phút — hãy Rerun lại Backend để hệ thống tự gia hạn mã QR mới.', 'Đóng', { duration: 5000, panelClass: ['error-snackbar'] });
            return;
          }
          this.snackBar.open('Không thể khởi tạo phiên thanh toán QR.', 'Đóng', { duration: 4000, panelClass: ['error-snackbar'] });
        },
        error: (err) => this.snackBar.open(err?.error?.message ?? 'Không mở được phiên thanh toán QR.', 'Đóng', { duration: 4500 }),
      });
  }

  closeQrModal(): void {
    if (this.confirmingPayment) return;
    this.qrModal = null;
  }

  confirmQrPayment(): void {
    if (!this.qrModal || this.confirmingPayment) return;
    const id = this.qrModal.appointmentId;
    this.confirmingPayment = true;
    this.appointmentService.confirmSandboxCheckout(id)
      .pipe(finalize(() => this.confirmingPayment = false))
      .subscribe({
        next: () => {
          this.qrModal = null;
          this.snackBar.open('Thanh toán mã QR thành công! Đã ghi nhận giao dịch.', 'Đóng', { duration: 4000 });
          this.loadAppointments();
        },
        error: (err) => this.snackBar.open(err?.error?.message ?? 'Đối soát thanh toán chưa thành công.', 'Đóng', { duration: 4500 }),
      });
  }

  private buildQrMatrix(payload: string): { x: number; y: number }[] {
    const size = 25;
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const placeFinder = (ox: number, oy: number) => {
      for (let dy = -1; dy <= 7; dy++) {
        for (let dx = -1; dx <= 7; dx++) {
          const x = ox + dx, y = oy + dy;
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          reserved[y][x] = true;
          const inOuter = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (dx === 0 || dx === 6 || dy === 0 || dy === 6);
          const inInner = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
          grid[y][x] = inOuter || inInner;
        }
      }
    };
    placeFinder(0, 0);
    placeFinder(size - 7, 0);
    placeFinder(0, size - 7);
    for (let i = 8; i < size - 8; i++) {
      reserved[6][i] = reserved[i][6] = true;
      grid[6][i] = grid[i][6] = i % 2 === 0;
    }
    let h = 2166136261;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (reserved[y][x]) continue;
        const ch = payload.charCodeAt((y * size + x) % payload.length);
        h = Math.imul(h ^ ch ^ (x * 31 + y * 17), 16777619);
        grid[y][x] = ((h >>> 3) & 1) === 1;
      }
    }
    const cells: { x: number; y: number }[] = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (grid[y][x]) cells.push({ x, y });
      }
    }
    return cells;
  }

  loadAppointments(): void {
    const request = ++this.listRequest;
    this.isLoading = true;
    this.hasError = false;
    this.errorMessage = '';

    const status = this.selectedStatusFilter === 'ALL' ? undefined : this.selectedStatusFilter;
    this.appointmentService.getMine(this.currentPage, this.pageSize, status).subscribe({
      next: (res) => {
        if (request !== this.listRequest) return;
        this.appointments = res.data?.content ?? [];
        this.totalElements = res.data?.totalElements ?? 0;
        this.applyFilter();
        this.isLoading = false;
      },
      error: (err) => {
        if (request !== this.listRequest) return;
        this.isLoading = false;
        this.hasError = true;
        this.errorMessage = err?.error?.message ?? 'Không thể kết nối đến máy chủ để tải lịch khám.';
      },
    });
  }

  setStatusFilter(status: 'ALL' | AppointmentStatus): void {
    this.selectedStatusFilter = status;
    this.currentPage = 0;
    this.loadAppointments();
  }

  applyFilter(): void {
    // Bộ lọc chạy ở máy chủ để tổng số và phân trang cùng một tập dữ liệu.
    this.filteredAppointments = [...this.appointments];
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadAppointments();
  }

  canCancel(appt: AppointmentResponse): boolean {
    return appt.visit?.status !== 'WAITING' && appt.visit?.status !== 'IN_PROGRESS' && (appt.status === 'PENDING' || appt.status === 'CONFIRMED') && clinicInstant(appt.startAt) > Date.now();
  }
  visitLabel(a: AppointmentResponse): string {
    return {WAITING:'Đã có mặt, đang chờ khám',IN_PROGRESS:'Đang khám',COMPLETED:'Đã khám xong',CANCELED:'Đã rút tiếp nhận'}[a.visit!.status];
  }

  reschedule(appointment: AppointmentResponse): void {
    if (this.cancelingIds.has(appointment.id)) return;
    this.dialog.open(RescheduleDialogComponent, {width:'680px', maxWidth:'95vw', data:{appointment,admin:false}})
      .afterClosed().subscribe(() => this.loadAppointments());
  }

  mapStatus(status: AppointmentStatus): StatusType {
    switch (status) {
      case 'PENDING':   return 'pending';
      case 'CONFIRMED': return 'confirmed';
      case 'COMPLETED': return 'completed';
      case 'CANCELED':  return 'cancelled';
      case 'EXPIRED': return 'expired';
      case 'NO_SHOW': return 'no-show';
      default:          return 'pending';
    }
  }

  cancelAppointment(appt: AppointmentResponse): void {
    if (this.cancelingIds.has(appt.id) || !this.canCancel(appt)) return;
    this.cancelingIds.add(appt.id);
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        title: 'Xác nhận hủy lịch khám',
        message: `Bạn có chắc chắn muốn hủy lịch khám với ${
          appt.doctorName ?? 'bác sĩ'
        } vào lúc ${appt.startAt?.replace('T', ' ')}?`,
        confirmText: 'Xác nhận hủy',
        cancelText: 'Giữ lịch hẹn',
        confirmColor: 'warn',
      } as ConfirmDialogData,
    });

    dialogRef.afterClosed().pipe(
      take(1),
      switchMap((confirmed: boolean) => confirmed && this.canCancel(appt) ? this.appointmentService.cancel(appt.id) : EMPTY),
      finalize(() => this.cancelingIds.delete(appt.id))
    ).subscribe({
        next: () => {
          this.snackBar.open('Đã hủy lịch khám thành công', 'Đóng', { duration: 3000 });
          this.loadAppointments();
        },
        error: (err: { error?: { message?: string } }) => {
          this.snackBar.open(err?.error?.message ?? 'Hủy lịch thất bại', 'Đóng', {
            duration: 3000,
          });
          this.loadAppointments();
        },
    });
  }

  goToDoctors(): void {
    this.router.navigate(['/patient/doctors']);
  }
}
