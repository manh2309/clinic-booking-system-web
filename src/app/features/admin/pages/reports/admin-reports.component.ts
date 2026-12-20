import { CommonModule } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { finalize, forkJoin } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { ApiResponse } from '../../../../core/models/api-response.model';
import { DoctorResponse } from '../../../../core/models/domain.model';
import { DoctorService } from '../../../../core/services/doctor.service';
import { clinicDateKey } from '../../../../core/utils/clinic-time';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';

export type ReportPeriodMode = 'MONTH' | 'DAY' | 'YEAR' | 'CUSTOM';

interface RevenueRow { day: string; count: number; amountVnd: number }

interface DailyCount {
  day: string;
  status: string;
  total: number;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, PageHeaderComponent],
  template: `
    <app-page-header title="Thống kê" subtitle="Tổng hợp lịch hẹn theo ngày khám, doanh thu thử nghiệm và xuất Excel"></app-page-header>
    <section class="panel">
      <div class="period-bar" role="group" aria-label="Chế độ thời gian thống kê">
        <button type="button" class="period-btn" [class.active]="periodMode === 'MONTH'" [disabled]="busy" (click)="applyPeriod('MONTH')">Theo tháng</button>
        <button type="button" class="period-btn" [class.active]="periodMode === 'DAY'" [disabled]="busy" (click)="applyPeriod('DAY')">Theo ngày</button>
        <button type="button" class="period-btn" [class.active]="periodMode === 'YEAR'" [disabled]="busy" (click)="applyPeriod('YEAR')">Theo năm</button>
        <button type="button" class="period-btn" [class.active]="periodMode === 'CUSTOM'" [disabled]="busy" (click)="applyPeriod('CUSTOM')">Tùy chỉnh</button>
      </div>
      <form (ngSubmit)="load()" class="filters">
        <label>Từ ngày <input type="date" name="from" [(ngModel)]="from" [disabled]="busy || periodMode !== 'CUSTOM'" required></label>
        <label>Đến ngày <input type="date" name="to" [(ngModel)]="to" [disabled]="busy || periodMode !== 'CUSTOM'" required></label>
        <label>Bác sĩ
          <select name="doctorId" [(ngModel)]="doctorId" [disabled]="busy">
            <option [ngValue]="null">Tất cả bác sĩ</option>
            <option *ngFor="let doctor of doctors" [ngValue]="doctor.id">{{ doctor.fullName }} — {{ doctor.specialtyName }}</option>
          </select>
        </label>
        <button mat-flat-button color="primary" type="submit" [disabled]="busy || !validRange">Xem thống kê</button>
        <button mat-stroked-button type="button" (click)="export()" [disabled]="busy || !validRange">Xuất Excel</button>
      </form>
      <p *ngIf="busy" role="status">Đang xử lý…</p>
      <p *ngIf="error" role="alert" class="error">{{ error }}</p>
    </section>
    <section class="panel" *ngIf="rows && !busy">
      <h2>Lịch hẹn theo ngày khám</h2>
      <p class="meta">{{ displayedRange }} · Tổng {{ total }} lịch hẹn</p>
      <p *ngIf="!rows.length">Kỳ này chưa có lịch hẹn.</p>
      <table *ngIf="rows.length">
        <thead><tr><th scope="col">Ngày khám</th><th scope="col">Trạng thái</th><th scope="col">Số lịch</th></tr></thead>
        <tbody>
          <tr *ngFor="let row of rows">
            <td>{{ row.day }}</td><td>{{ statusLabels[row.status] || row.status }}</td><td>{{ row.total }}</td>
          </tr>
        </tbody>
      </table>
      <h2>Doanh thu thử nghiệm theo ngày thanh toán</h2>
      <p class="meta">Tổng thu {{ revenueTotal | number }} ₫</p>
      <p *ngIf="!revenue.length">Kỳ này chưa có giao dịch thử nghiệm được xác nhận.</p>
      <table *ngIf="revenue.length">
        <thead><tr><th scope="col">Ngày thanh toán</th><th scope="col">Số giao dịch</th><th scope="col">Số tiền (VND)</th></tr></thead>
        <tbody>
          <tr *ngFor="let row of revenue"><td>{{ row.day }}</td><td>{{ row.count }}</td><td>{{ row.amountVnd | number }}</td></tr>
        </tbody>
      </table>
    </section>
  `,
  styles: [`
    .panel { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:20px; margin:16px 0; }
    .period-bar { display:inline-flex; flex-wrap:wrap; gap:6px; background:#f1f5f9; padding:5px; border-radius:10px; margin-bottom:16px; }
    .period-btn { border:0; border-radius:8px; padding:8px 16px; font:inherit; font-size:13px; font-weight:600; color:#475569; background:transparent; cursor:pointer; transition:all .15s ease; }
    .period-btn:hover:not(:disabled) { color:#0f172a; background:rgba(255,255,255,.65); }
    .period-btn.active { background:#0284c7; color:#fff; box-shadow:0 2px 8px rgba(2,132,199,.25); }
    .period-btn:disabled { opacity:.6; cursor:not-allowed; }
    .filters { display:flex; flex-wrap:wrap; align-items:end; gap:1rem; }
    label { display:grid; gap:.4rem; font-weight:500; color:#334155; }
    input, select { min-height:2.5rem; padding:.35rem .7rem; font:inherit; border:1px solid #cbd5e1; border-radius:8px; background:#fff; }
    input:disabled, select:disabled { background:#f1f5f9; color:#64748b; cursor:not-allowed; }
    .meta { color:#475669; margin:.25rem 0 1rem; }
    .error { color:#b91c1c; }
    h2 { margin:1.25rem 0 .25rem; font-size:1.1rem; }
    h2:first-child { margin-top:0; }
    table { width:100%; border-collapse:collapse; margin-bottom:1rem; }
    th, td { border-bottom:1px solid #e2e8f0; padding:.75rem; text-align:left; }
  `],
})
export class AdminReportsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly doctorService = inject(DoctorService);
  private readonly url = environment.apiBaseUrl + '/admin/reports/appointments';
  periodMode: ReportPeriodMode = 'MONTH';
  from = '';
  to = '';
  doctorId: number | null = null;
  doctors: DoctorResponse[] = [];
  busy = false;
  error = '';
  rows: DailyCount[] | null = null;
  displayedRange = '';
  total = 0;
  revenue: RevenueRow[] = [];
  revenueTotal = 0;
  readonly statusLabels: Record<string, string> = {
    PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', COMPLETED: 'Hoàn thành',
    CANCELED: 'Đã hủy', EXPIRED: 'Hết hạn', NO_SHOW: 'Vắng mặt',
  };

  ngOnInit(): void {
    this.doctorService.getAllForAdmin(0, 100).subscribe({
      next: response => this.doctors = response.data?.content ?? [],
      error: () => this.doctors = [],
    });
    this.applyPeriod('MONTH');
  }

  applyPeriod(mode: ReportPeriodMode, today = clinicDateKey()): void {
    this.periodMode = mode;
    if (mode === 'CUSTOM') return;
    const [y, m] = today.split('-').map(Number);
    if (mode === 'DAY') {
      this.from = today;
      this.to = today;
    } else if (mode === 'MONTH') {
      this.from = `${today.slice(0, 8)}01`;
      this.to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    } else if (mode === 'YEAR') {
      this.from = `${y}-01-01`;
      this.to = `${y}-12-31`;
    }
    this.load();
  }

  get validRange(): boolean {
    return !!this.from && !!this.to && this.from <= this.to;
  }

  private get params(): HttpParams {
    let params = new HttpParams().set('from', this.from).set('to', this.to);
    if (this.doctorId !== null) params = params.set('doctorId', String(this.doctorId));
    return params;
  }

  load(): void {
    if (this.busy || !this.validRange) return;
    this.busy = true;
    this.error = '';
    this.rows = null;
    const selectedDoctor = this.doctors.find(d => d.id === this.doctorId);
    const docLabel = selectedDoctor ? (selectedDoctor.fullName.startsWith('BS.') ? selectedDoctor.fullName : 'BS. ' + selectedDoctor.fullName) : '';
    const range = this.from + ' – ' + this.to + (docLabel ? ' · ' + docLabel : '');
    const params = this.params;
    forkJoin({
      appointments: this.http.get<ApiResponse<DailyCount[]>>(this.url, { params }),
      revenue: this.http.get<ApiResponse<RevenueRow[]>>(this.url + '/revenue', { params }),
    })
      .pipe(finalize(() => this.busy = false))
      .subscribe({
        next: response => {
          this.rows = response.appointments.data;
          this.revenue = response.revenue.data;
          this.revenueTotal = this.revenue.reduce((sum, row) => sum + row.amountVnd, 0);
          this.displayedRange = range;
          this.total = this.rows.reduce((sum, row) => sum + row.total, 0);
        },
        error: () => this.error = 'Không tải được thống kê. Kiểm tra lại khoảng ngày, tối đa 366 ngày.',
      });
  }

  export(): void {
    if (this.busy || !this.validRange) return;
    this.busy = true;
    this.error = '';
    const filename = 'lich-hen-' + this.from + '_' + this.to + '.xlsx';
    this.http.get(this.url + '/xlsx', { params: this.params, responseType: 'blob' })
      .pipe(finalize(() => this.busy = false))
      .subscribe({
        next: blob => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        error: () => this.error = 'Không tải được file Excel.',
      });
  }
}
