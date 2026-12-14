import { useState } from 'react';

interface StorageCardProps {
  totalStorage: number;
  usedStorage: number;
  remainingStorage: number;
  storagePercentage: number;
  title?: string;
  showDetails?: boolean;
}

export default function StorageCard({ 
  totalStorage, 
  usedStorage, 
  remainingStorage, 
  storagePercentage,
  title = 'Storage Usage',
  showDetails = true 
}: StorageCardProps) {
  const [expanded, setExpanded] = useState(false);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStorageColor = (percentage: number) => {
    if (percentage > 90) return 'bg-red-500';
    if (percentage > 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getStorageIcon = (percentage: number) => {
    if (percentage > 90) {
      return (
        <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 15.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      );
    }
    if (percentage > 70) {
      return (
        <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    }
    return (
      <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          {getStorageIcon(storagePercentage)}
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            <p className="text-sm text-gray-600">
              {formatBytes(usedStorage)} of {formatBytes(totalStorage)} used
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-gray-900">{storagePercentage.toFixed(1)}%</p>
          <p className="text-xs text-gray-500">used</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-4">
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className={`h-3 rounded-full transition-all duration-300 ease-out ${getStorageColor(storagePercentage)}`}
            style={{ width: `${Math.min(storagePercentage, 100)}%` }}
          ></div>
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>{formatBytes(usedStorage)}</span>
          <span>{formatBytes(totalStorage)}</span>
        </div>
      </div>

      {/* Quick Stats */}
      {showDetails && (
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-xs text-gray-500">Used</p>
            <p className="text-sm font-semibold text-gray-900">{formatBytes(usedStorage)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Free</p>
            <p className="text-sm font-semibold text-green-600">{formatBytes(remainingStorage)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Status</p>
            <p className={`text-sm font-semibold ${
              storagePercentage > 90 ? 'text-red-600' :
              storagePercentage > 70 ? 'text-yellow-600' :
              'text-green-600'
            }`}>
              {storagePercentage > 90 ? 'Critical' :
               storagePercentage > 70 ? 'Warning' :
               'Healthy'}
            </p>
          </div>
        </div>
      )}

      {/* Expandable Details */}
      {showDetails && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-sm text-blue-600 hover:text-blue-800 flex items-center space-x-1"
          >
            <span>{expanded ? 'Hide' : 'Show'} Details</span>
            <svg 
              className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {expanded && (
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Storage Type</span>
                <span className="font-medium">Primary Storage</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Last Updated</span>
                <span className="font-medium">Just now</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Compression</span>
                <span className="font-medium">Enabled</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Backup Status</span>
                <span className="font-medium text-green-600">Active</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
