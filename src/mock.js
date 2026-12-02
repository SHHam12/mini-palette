// Fixed response for building the UI without Bedrock calls (MOCK_BEDROCK=1).
const SAMPLE = {
  mock: true,
  summary: 'A warm crimson cloak over cool steel armor, with natural skin and a dusty earth base.',
  harmony: 'complementary (warm red vs. cool blue-grey)',
  parts: [
    {
      name: 'Cloak',
      base: { hex: '#8B2E2E', label: 'Crimson' },
      shade: { hex: '#4A1414', label: 'Dark maroon' },
      highlight: { hex: '#C8604E', label: 'Brick red' },
      why: 'The warm red is the focal point and stands out against the cool armor.',
    },
    {
      name: 'Armor',
      base: { hex: '#6E7B8B', label: 'Steel blue-grey' },
      shade: { hex: '#343C47', label: 'Gunmetal' },
      highlight: { hex: '#B7C2CE', label: 'Pale silver' },
      why: 'Cool grey makes the red cloak feel even warmer next to it.',
    },
    {
      name: 'Skin',
      base: { hex: '#D49A7A', label: 'Light flesh' },
      shade: { hex: '#9A5E44', label: 'Warm brown' },
      highlight: { hex: '#F0C7AE', label: 'Peach' },
      why: 'A slightly warm skin tone ties in with the cloak.',
    },
    {
      name: 'Base',
      base: { hex: '#7A6A52', label: 'Earth brown' },
      shade: { hex: '#3F3527', label: 'Dark soil' },
      highlight: { hex: '#B5A385', label: 'Dry sand' },
      why: 'Neutral earth keeps attention on the figure.',
    },
  ],
  tips: [
    'Thin each paint with a little water so it flows like milk.',
    'Apply shade in the recesses, then highlight only the raised edges.',
  ],
};

export async function mockScheme() {
  return structuredClone(SAMPLE);
}
