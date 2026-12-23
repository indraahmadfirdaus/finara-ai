export const ASSET_TYPES = ['bank', 'investment', 'property', 'vehicle', 'other'] as const
export type AssetType = typeof ASSET_TYPES[number]

export const MAINTENANCE_CATEGORIES = {
  routine: 'Perawatan rutin',
  repair: 'Perbaikan',
  parts: 'Suku cadang',
  tires: 'Ban',
  renovation: 'Renovasi',
  electrical: 'Kelistrikan',
  plumbing: 'Pipa & saluran air',
  other: 'Lainnya',
} as const
export type MaintenanceCategory = keyof typeof MAINTENANCE_CATEGORIES
export const MAINTENANCE_CATEGORY_IDS = Object.keys(MAINTENANCE_CATEGORIES) as MaintenanceCategory[]

const MAINTENANCE_BY_TYPE: Partial<Record<AssetType, {
  categories: readonly MaintenanceCategory[]
  expenseCategory: string
}>> = {
  vehicle: { categories: ['routine', 'repair', 'parts', 'tires', 'other'], expenseCategory: 'Transportasi' },
  property: { categories: ['routine', 'repair', 'renovation', 'electrical', 'plumbing', 'other'], expenseCategory: 'Rumah' },
  other: { categories: ['routine', 'repair', 'parts', 'other'], expenseCategory: 'Lainnya' },
}

export function getMaintenanceOptions(type: AssetType) {
  return MAINTENANCE_BY_TYPE[type]
}
