import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AdminReportsComponent } from './admin-reports.component';
import { DoctorService } from '../../../../core/services/doctor.service';
import { environment } from '../../../../../environments/environment';

describe('AdminReportsComponent', () => {
  let httpMock: HttpTestingController;
  let component: AdminReportsComponent;
  const baseUrl = environment.apiBaseUrl + '/admin/reports/appointments';

  beforeEach(async () => {
    const doctorService = jasmine.createSpyObj<DoctorService>('DoctorService', ['getAllForAdmin']);
    doctorService.getAllForAdmin.and.returnValue(of({
      code: 1000,
      message: 'Success',
      data: {
        content: [{
          id: 7, fullName: 'Nguyễn Văn An', specialtyId: 1, specialtyName: 'Nội tổng quát',
          qualification: 'BS', description: '', active: true,
        }],
        page: 0, size: 100, totalElements: 1, totalPages: 1, last: true,
      },
    }));

    await TestBed.configureTestingModule({
      imports: [AdminReportsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DoctorService, useValue: doctorService },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminReportsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    // Flush default current-month auto-load triggered on init
    const initApptReq = httpMock.expectOne(`${baseUrl}?from=${component.from}&to=${component.to}`);
    const initRevReq = httpMock.expectOne(`${baseUrl}/revenue?from=${component.from}&to=${component.to}`);
    initApptReq.flush({ code: 1000, message: 'OK', data: [] });
    initRevReq.flush({ code: 1000, message: 'OK', data: [] });
  });

  afterEach(() => httpMock.verify());

  it('defaults to current month on entry and supports day, year, and custom modes', async () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.periodMode).toBe('MONTH');
    expect(comp.from.endsWith('-01')).toBeTrue();
    httpMock.expectOne(`${baseUrl}?from=${comp.from}&to=${comp.to}`).flush({ code: 1000, message: 'OK', data: [] });
    httpMock.expectOne(`${baseUrl}/revenue?from=${comp.from}&to=${comp.to}`).flush({ code: 1000, message: 'OK', data: [] });
    fixture.detectChanges();
    await fixture.whenStable();

    const dateInputs = () => Array.from(fixture.nativeElement.querySelectorAll('input[type="date"]')) as HTMLInputElement[];
    expect(dateInputs().every(i => i.disabled)).toBeTrue();

    comp.applyPeriod('DAY', '2026-12-17');
    expect(comp.from).toBe('2026-12-17');
    expect(comp.to).toBe('2026-12-17');
    httpMock.expectOne(`${baseUrl}?from=2026-12-17&to=2026-12-17`).flush({ code: 1000, message: 'OK', data: [] });
    httpMock.expectOne(`${baseUrl}/revenue?from=2026-12-17&to=2026-12-17`).flush({ code: 1000, message: 'OK', data: [] });

    comp.applyPeriod('YEAR', '2026-12-17');
    expect(comp.from).toBe('2026-01-01');
    expect(comp.to).toBe('2026-12-31');
    httpMock.expectOne(`${baseUrl}?from=2026-01-01&to=2026-12-31`).flush({ code: 1000, message: 'OK', data: [] });
    httpMock.expectOne(`${baseUrl}/revenue?from=2026-01-01&to=2026-12-31`).flush({ code: 1000, message: 'OK', data: [] });

    comp.applyPeriod('CUSTOM', '2026-12-17');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dateInputs().every(i => !i.disabled)).toBeTrue();
  });

  it('loads doctor options and validates date range', () => {
    expect(component.doctors.length).toBe(1);
    component.from = '2026-12-10';
    component.to = '2026-12-01';
    expect(component.validRange).toBeFalse();
    component.to = '2026-12-15';
    expect(component.validRange).toBeTrue();
  });

  it('forwards optional doctorId to appointment, revenue, and Excel requests', () => {
    component.from = '2026-11-24';
    component.to = '2026-11-30';
    component.doctorId = 7;
    component.load();

    const apptReq = httpMock.expectOne(`${baseUrl}?from=2026-11-24&to=2026-11-30&doctorId=7`);
    const revReq = httpMock.expectOne(`${baseUrl}/revenue?from=2026-11-24&to=2026-11-30&doctorId=7`);
    apptReq.flush({ code: 1000, message: 'OK', data: [{ day: '2026-11-24', status: 'COMPLETED', total: 3 }] });
    revReq.flush({ code: 1000, message: 'OK', data: [{ day: '2026-11-24', count: 2, amountVnd: 100000 }] });

    expect(component.total).toBe(3);
    expect(component.revenueTotal).toBe(100000);
    expect(component.displayedRange).toContain('BS. Nguyễn Văn An');

    spyOn(URL, 'createObjectURL').and.returnValue('blob:mock');
    component.export();
    const xlsxReq = httpMock.expectOne(`${baseUrl}/xlsx?from=2026-11-24&to=2026-11-30&doctorId=7`);
    expect(xlsxReq.request.responseType).toBe('blob');
    xlsxReq.flush(new Blob(['xlsx']));
  });
});
