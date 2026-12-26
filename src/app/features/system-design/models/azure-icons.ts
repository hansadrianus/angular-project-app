import { DesignIcon } from './system-design.model';

interface AzureIconSpec {
  id: string;
  name: string;
  category: string;
  color: string;
  glyph: string;
}

// Simple white glyphs on a colored tile, drawn in a 64x64 viewBox.
const SPECS: AzureIconSpec[] = [
  { id: 'azure-vm', name: 'Virtual Machine', category: 'Compute', color: '#0078d4',
    glyph: '<rect x="14" y="16" width="36" height="25" rx="2" fill="none" stroke="#fff" stroke-width="4"/><path d="M26 49h12M32 41v8" stroke="#fff" stroke-width="4"/>' },
  { id: 'azure-app-service', name: 'App Service', category: 'Compute', color: '#0078d4',
    glyph: '<circle cx="32" cy="32" r="17" fill="none" stroke="#fff" stroke-width="4"/><path d="M15 32h34M32 15c-9 9-9 25 0 34M32 15c9 9 9 25 0 34" fill="none" stroke="#fff" stroke-width="3"/>' },
  { id: 'azure-functions', name: 'Function App', category: 'Compute', color: '#c77d00',
    glyph: '<path d="M35 12 20 36h11l-3 16 16-25H33z" fill="#fff"/>' },
  { id: 'azure-aks', name: 'Kubernetes Service', category: 'Containers', color: '#326ce5',
    glyph: '<path d="M32 13 48 22v20L32 51 16 42V22z" fill="none" stroke="#fff" stroke-width="4"/><circle cx="32" cy="32" r="5" fill="#fff"/>' },
  { id: 'azure-container-apps', name: 'Container Apps', category: 'Containers', color: '#0f6cbd',
    glyph: '<rect x="14" y="16" width="16" height="14" fill="#fff"/><rect x="34" y="16" width="16" height="14" fill="#fff"/><rect x="24" y="34" width="16" height="14" fill="#fff"/>' },
  { id: 'azure-acr', name: 'Container Registry', category: 'Containers', color: '#2e7bd0',
    glyph: '<path d="M14 26 32 16l18 10v14L32 50 14 40z" fill="none" stroke="#fff" stroke-width="4"/><path d="M32 30v20" stroke="#fff" stroke-width="3"/>' },
  { id: 'azure-sql', name: 'SQL Database', category: 'Databases', color: '#1a5fb4',
    glyph: '<ellipse cx="32" cy="18" rx="15" ry="6" fill="#fff"/><path d="M17 18v26c0 3 7 6 15 6s15-3 15-6V18c0 3-7 6-15 6s-15-3-15-6z" fill="none" stroke="#fff" stroke-width="3"/><path d="M17 31c0 3 7 6 15 6s15-3 15-6" fill="none" stroke="#fff" stroke-width="3"/>' },
  { id: 'azure-cosmos', name: 'Cosmos DB', category: 'Databases', color: '#4b2a8a',
    glyph: '<circle cx="32" cy="32" r="6" fill="#fff"/><ellipse cx="32" cy="32" rx="20" ry="8" fill="none" stroke="#fff" stroke-width="3" transform="rotate(30 32 32)"/><ellipse cx="32" cy="32" rx="20" ry="8" fill="none" stroke="#fff" stroke-width="3" transform="rotate(-30 32 32)"/>' },
  { id: 'azure-redis', name: 'Cache for Redis', category: 'Databases', color: '#a4262c',
    glyph: '<path d="M32 14 50 22 32 30 14 22z" fill="#fff"/><path d="M14 30l18 8 18-8M14 38l18 8 18-8" fill="none" stroke="#fff" stroke-width="4"/>' },
  { id: 'azure-storage', name: 'Storage Account', category: 'Storage', color: '#0b7a75',
    glyph: '<rect x="14" y="14" width="36" height="10" fill="#fff"/><rect x="14" y="27" width="36" height="10" fill="#fff"/><rect x="14" y="40" width="36" height="10" fill="#fff"/>' },
  { id: 'azure-vnet', name: 'Virtual Network', category: 'Networking', color: '#005ba1',
    glyph: '<path d="M24 22 14 32l10 10M40 22l10 10-10 10" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="32" r="4" fill="#fff"/>' },
  { id: 'azure-lb', name: 'Load Balancer', category: 'Networking', color: '#0078d4',
    glyph: '<circle cx="32" cy="16" r="5" fill="#fff"/><circle cx="16" cy="48" r="5" fill="#fff"/><circle cx="32" cy="48" r="5" fill="#fff"/><circle cx="48" cy="48" r="5" fill="#fff"/><path d="M32 21v11M32 32 16 43M32 32v11M32 32l16 11" stroke="#fff" stroke-width="3" fill="none"/>' },
  { id: 'azure-front-door', name: 'Front Door', category: 'Networking', color: '#005ba1',
    glyph: '<path d="M14 18h36v28H14z" fill="none" stroke="#fff" stroke-width="4"/><path d="M22 32h20m-7-7 7 7-7 7" fill="none" stroke="#fff" stroke-width="4"/>' },
  { id: 'azure-firewall', name: 'Firewall', category: 'Networking', color: '#b4370b',
    glyph: '<path d="M14 18h36v8H14zM14 30h16v8H14zM34 30h16v8H34zM14 42h36v6H14z" fill="#fff"/>' },
  { id: 'azure-apim', name: 'API Management', category: 'Integration', color: '#0f6cbd',
    glyph: '<path d="M22 20 12 32l10 12M42 20l10 12-10 12" fill="none" stroke="#fff" stroke-width="5"/><path d="M36 16 28 48" stroke="#fff" stroke-width="4"/>' },
  { id: 'azure-service-bus', name: 'Service Bus', category: 'Integration', color: '#0078d4',
    glyph: '<rect x="12" y="22" width="40" height="8" fill="#fff"/><rect x="12" y="34" width="40" height="8" fill="#fff"/><path d="M44 14l8 8-8 8" fill="none" stroke="#fff" stroke-width="3"/>' },
  { id: 'azure-event-hub', name: 'Event Hubs', category: 'Integration', color: '#0b7a75',
    glyph: '<circle cx="32" cy="32" r="6" fill="#fff"/><path d="M14 20l12 8M14 44l12-8M50 20 38 28M50 44 38 36" stroke="#fff" stroke-width="4"/>' },
  { id: 'azure-key-vault', name: 'Key Vault', category: 'Security', color: '#8a6d00',
    glyph: '<circle cx="24" cy="32" r="9" fill="none" stroke="#fff" stroke-width="5"/><path d="M33 32h18M44 32v8M51 32v6" stroke="#fff" stroke-width="5"/>' },
  { id: 'azure-entra', name: 'Entra ID', category: 'Security', color: '#006cbe',
    glyph: '<circle cx="32" cy="24" r="9" fill="#fff"/><path d="M14 50c0-12 8-16 18-16s18 4 18 16z" fill="#fff"/>' },
  { id: 'azure-monitor', name: 'Monitor', category: 'Management', color: '#0078d4',
    glyph: '<path d="M12 44h40" stroke="#fff" stroke-width="4"/><path d="M14 38l10-12 8 8 12-16 6 8" fill="none" stroke="#fff" stroke-width="4"/>' },
  { id: 'azure-devops', name: 'DevOps', category: 'Management', color: '#0b5cad',
    glyph: '<path d="M32 32c-8-12-20-4-14 4s20-4 14-12-20 0-14 8" fill="none" stroke="#fff" stroke-width="4" transform="translate(7 3)"/>' },
  { id: 'azure-user', name: 'User / Client', category: 'General', color: '#475569',
    glyph: '<circle cx="32" cy="24" r="9" fill="#fff"/><path d="M14 50c0-12 8-16 18-16s18 4 18 16z" fill="#fff"/>' },
];

function toDataUri(spec: AzureIconSpec): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="10" fill="${spec.color}"/>${spec.glyph}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const AZURE_ICONS: DesignIcon[] = SPECS.map((spec) => ({
  id: spec.id,
  name: spec.name,
  category: spec.category,
  src: toDataUri(spec),
  custom: false,
}));
