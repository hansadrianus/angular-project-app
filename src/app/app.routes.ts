import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./landing.component').then((module) => module.LandingComponent)
  },
  {
    path: 'gantt',
    loadComponent: () =>
      import('./features/gantt/gantt-page.component').then(
        (module) => module.GanttPageComponent
      )
  },
  {
    path: 'erd',
    loadComponent: () =>
      import('./features/erd/erd.component').then((module) => module.ErdComponent)
  },
  { path: '**', redirectTo: '' }
];
