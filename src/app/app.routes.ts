import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./landing.component').then((module) => module.LandingComponent),
  },
  {
    path: 'ide',
    loadComponent: () =>
      import('./features/ide/ide.component').then((module) => module.IdeComponent),
  },
  {
    path: 'gantt',
    loadComponent: () =>
      import('./features/gantt/gantt-page.component').then((module) => module.GanttPageComponent),
  },
  {
    path: 'erd',
    loadComponent: () =>
      import('./features/erd/erd.component').then((module) => module.ErdComponent),
  },
  {
    path: 'flowchart',
    loadComponent: () =>
      import('./features/flowchart/flowchart.component').then(
        (module) => module.FlowchartComponent,
      ),
  },
  {
    path: 'system-design',
    loadComponent: () =>
      import('./features/system-design/system-design.component').then(
        (module) => module.SystemDesignComponent,
      ),
  },
  {
    path: 'pdf',
    loadComponent: () =>
      import('./features/pdf/pdf.component').then((module) => module.PdfComponent),
  },
  { path: '**', redirectTo: '' },
];
