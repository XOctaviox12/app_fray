import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { SesionService } from './sesion.service';

describe('SesionService', () => {
  let service: SesionService;

  beforeEach(async () => {
    spyOn(Preferences, 'get').and.returnValue(Promise.resolve({ value: null }));
    TestBed.configureTestingModule({});
    service = TestBed.inject(SesionService);
    await service.listo;
  });

  it('se crea sin recuperar una sesión guardada', () => {
    expect(service).toBeTruthy();
    expect(service.loggedIn).toBeFalse();
  });
});
