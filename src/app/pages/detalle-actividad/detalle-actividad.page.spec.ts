import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { DetalleActividadPage } from './detalle-actividad.page';

describe('DetalleActividadPage', () => {
  let component: DetalleActividadPage;
  let fixture: ComponentFixture<DetalleActividadPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } }],
    });
    fixture = TestBed.createComponent(DetalleActividadPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
