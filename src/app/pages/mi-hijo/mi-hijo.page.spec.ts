import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { MiHijoPage } from './mi-hijo.page';

describe('MiHijoPage', () => {
  let component: MiHijoPage;
  let fixture: ComponentFixture<MiHijoPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } }, paramMap: of({ get: () => null }) } }],
    });
    fixture = TestBed.createComponent(MiHijoPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
