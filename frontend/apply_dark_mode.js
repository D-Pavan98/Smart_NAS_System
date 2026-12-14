const fs = require('fs');
const path = require('path');

const tailwindPages = [
  'pages/auth/login.tsx',
  'pages/auth/register.tsx',
  'pages/dashboard/index.tsx',
  'pages/backup/index.tsx',
  'pages/network/index.tsx',
  'pages/settings/index.tsx'
];

const inlinePages = [
  'pages/files/index.tsx',
  'pages/analytics/index.tsx',
  'pages/sharelink/index.tsx'
];

const layoutFile = 'components/Layout.tsx';

function fileTransform(filePath, transformer) {
  const fullPath = path.resolve('C:\\Users\\Pavan\\Desktop\\CN CP G-10\\CN Project\\frontend\\src', filePath);
  if (!fs.existsSync(fullPath)) {
    console.log(`Missing file: ${fullPath}`);
    return;
  }
  let code = fs.readFileSync(fullPath, 'utf8');
  code = transformer(code, fullPath);
  fs.writeFileSync(fullPath, code, 'utf8');
  console.log(`Updated: ${fullPath}`);
}

function processTailwind(code) {
  let c = code;
  c = c.replace(/bg-white/g, 'bg-[#1A1D27]');
  c = c.replace(/bg-gray-50/g, 'bg-[#0F1117]');
  c = c.replace(/text-gray-900/g, 'text-slate-100');
  c = c.replace(/text-gray-800/g, 'text-slate-100');
  c = c.replace(/text-gray-500/g, 'text-slate-400');
  c = c.replace(/text-gray-600/g, 'text-slate-400');
  c = c.replace(/text-gray-700/g, 'text-slate-300');
  c = c.replace(/text-gray-400/g, 'text-slate-500');
  c = c.replace(/border-gray-200/g, 'border-[#2E3347]');
  c = c.replace(/border-gray-100/g, 'border-[#2E3347]');
  c = c.replace(/hover:bg-gray-50/g, 'hover:bg-[#22263A]');
  c = c.replace(/hover:bg-gray-100/g, 'hover:bg-[#22263A]');
  c = c.replace(/bg-gray-200/g, 'bg-[#2E3347]');
  c = c.replace(/bg-gray-100/g, 'bg-[#22263A]');
  c = c.replace(/divide-gray-100/g, 'divide-[#2E3347]');
  c = c.replace(/divide-gray-200/g, 'divide-[#2E3347]');
  c = c.replace(/bg-blue-50/g, 'bg-[#3B82F6]/10');
  c = c.replace(/bg-blue-100/g, 'bg-[#3B82F6]/20');
  c = c.replace(/bg-green-50/g, 'bg-[#10B981]/10');
  c = c.replace(/bg-green-100/g, 'bg-[#10B981]/20');
  c = c.replace(/bg-red-50/g, 'bg-[#EF4444]/10');
  c = c.replace(/bg-red-100/g, 'bg-[#EF4444]/20');
  c = c.replace(/bg-yellow-50/g, 'bg-[#F59E0B]/10');
  c = c.replace(/bg-yellow-100/g, 'bg-[#F59E0B]/20');
  c = c.replace(/bg-purple-50/g, 'bg-[#8B5CF6]/10');
  return c;
}

function processInline(code) {
  let c = code;
  
  // Replace backgrounds
  c = c.replace(/'#F8FAFC'/gi, "'#0F1117'");
  c = c.replace(/'#fff'/gi, "'#1A1D27'");
  c = c.replace(/'#ffffff'/gi, "'#1A1D27'");
  c = c.replace(/'#F9FAFB'/gi, "'#0F1117'");
  c = c.replace(/'#F3F4F6'/gi, "'#1A1D27'");
  
  // Replace text colors
  c = c.replace(/'#1E293B'/gi, "'#F1F5F9'");
  c = c.replace(/'#0F172A'/gi, "'#F1F5F9'");
  c = c.replace(/'#111827'/gi, "'#F1F5F9'");
  c = c.replace(/'#374151'/gi, "'#94A3B8'");
  c = c.replace(/'#6B7280'/gi, "'#94A3B8'");
  c = c.replace(/'#9CA3AF'/gi, "'#64748B'");
  c = c.replace(/'#94A3B8'/gi, "'#64748B'");
  
  // Replace borders
  c = c.replace(/'#E2E8F0'/gi, "'#2E3347'");
  c = c.replace(/'#CBD5E1'/gi, "'#2E3347'");
  c = c.replace(/'#E5E7EB'/gi, "'#2E3347'");
  
  // Replace specific inline row hover background logic
  c = c.replace(/hovering \? '#0F1117' : 'transparent'/g, "hovering ? '#22263A' : 'transparent'");
  
  c = c.replace(/hover:bg-gray-50/g, 'hover:bg-[#22263A]'); // in case there's tailwind embedded

  // Fix some high contrast things if present
  c = c.replace(/'#EFF6FF'/g, "'#3B82F620'");
  c = c.replace(/'#BFDBFE'/g, "'#3B82F640'");

  return c;
}

function processLayout(code) {
  let c = processTailwind(code);
  // Revert active nav if needed
  c = c.replace(/bg-\[#3B82F6\]\/20 text-blue-900/g, 'bg-[#3B82F6] text-white');
  c = c.replace(/bg-blue-100 text-blue-900/g, 'bg-[#3B82F6] text-white');
  c = c.replace(/text-slate-400 hover:bg-\[#0F1117\] hover:text-slate-100/g, 'text-slate-400 hover:bg-[#22263A] hover:text-slate-100');
  
  // Layout logout buttons
  c = c.replace(/text-red-600 hover:bg-\[#EF4444\]\/10/g, 'text-red-400 hover:bg-red-900/20');
  c = c.replace(/text-red-600 hover:bg-red-50/g, 'text-red-400 hover:bg-red-900/20');
  
  // Mobile backdrop
  c = c.replace(/bg-gray-600 bg-opacity-75/g, 'bg-[#0F1117] bg-opacity-80');
  return c;
}

tailwindPages.forEach(p => fileTransform(p, processTailwind));
inlinePages.forEach(p => fileTransform(p, processInline));
fileTransform(layoutFile, processLayout);
