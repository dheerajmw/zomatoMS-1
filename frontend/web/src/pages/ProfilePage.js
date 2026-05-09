import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../contexts/AuthContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { User, Mail, Phone, MapPin, Edit2, Save, X } from 'lucide-react';

export const ProfilePage = () => {
  const { user, updateUser, isLoading } = useAuth();
  const [isEditing, setIsEditing] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    defaultValues: {
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      phone: user?.phone || '',
      address: user?.address || '',
      city: user?.city || '',
      state: user?.state || '',
      country: user?.country || '',
      postal_code: user?.postal_code || '',
    },
  });

  const onSubmit = async (data) => {
    const result = await updateUser({
      user_id: user.user_id,
      ...data,
    });

    if (result.success) {
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    reset();
    setIsEditing(false);
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white shadow-sm rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="btn btn-outline flex items-center space-x-2"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex space-x-2">
                <button
                  onClick={handleCancel}
                  className="btn btn-ghost flex items-center space-x-2"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
                <button
                  onClick={handleSubmit(onSubmit)}
                  disabled={isLoading}
                  className="btn btn-primary flex items-center space-x-2"
                >
                  {isLoading ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Save</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Basic Information
              </h2>

              <div>
                <label className="form-label">First Name</label>
                {isEditing ? (
                  <input
                    {...register('first_name', {
                      required: 'First name is required',
                      minLength: {
                        value: 2,
                        message: 'First name must be at least 2 characters',
                      },
                    })}
                    className={`input ${errors.first_name ? 'input-error' : ''}`}
                    disabled={isLoading}
                  />
                ) : (
                  <div className="flex items-center space-x-2 text-gray-900">
                    <User className="w-4 h-4 text-gray-400" />
                    <span>{user.first_name}</span>
                  </div>
                )}
                {errors.first_name && (
                  <p className="form-error">{errors.first_name.message}</p>
                )}
              </div>

              <div>
                <label className="form-label">Last Name</label>
                {isEditing ? (
                  <input
                    {...register('last_name', {
                      required: 'Last name is required',
                      minLength: {
                        value: 2,
                        message: 'Last name must be at least 2 characters',
                      },
                    })}
                    className={`input ${errors.last_name ? 'input-error' : ''}`}
                    disabled={isLoading}
                  />
                ) : (
                  <div className="flex items-center space-x-2 text-gray-900">
                    <User className="w-4 h-4 text-gray-400" />
                    <span>{user.last_name}</span>
                  </div>
                )}
                {errors.last_name && (
                  <p className="form-error">{errors.last_name.message}</p>
                )}
              </div>

              <div>
                <label className="form-label">Email Address</label>
                <div className="flex items-center space-x-2 text-gray-900">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <span>{user.email}</span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Email cannot be changed
                </p>
              </div>

              <div>
                <label className="form-label">Phone Number</label>
                {isEditing ? (
                  <input
                    {...register('phone', {
                      pattern: {
                        value: /^[+]?[\d\s\-\(\)]+$/,
                        message: 'Invalid phone number',
                      },
                    })}
                    className={`input ${errors.phone ? 'input-error' : ''}`}
                    placeholder="+1 (555) 123-4567"
                    disabled={isLoading}
                  />
                ) : (
                  <div className="flex items-center space-x-2 text-gray-900">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span>{user.phone || 'Not provided'}</span>
                  </div>
                )}
                {errors.phone && (
                  <p className="form-error">{errors.phone.message}</p>
                )}
              </div>
            </div>

            {/* Address Information */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Address Information
              </h2>

              <div>
                <label className="form-label">Address</label>
                {isEditing ? (
                  <textarea
                    {...register('address')}
                    className={`input ${errors.address ? 'input-error' : ''}`}
                    rows={2}
                    placeholder="Enter your address"
                    disabled={isLoading}
                  />
                ) : (
                  <div className="flex items-center space-x-2 text-gray-900">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span>{user.address || 'Not provided'}</span>
                  </div>
                )}
                {errors.address && (
                  <p className="form-error">{errors.address.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">City</label>
                  {isEditing ? (
                    <input
                      {...register('city')}
                      className={`input ${errors.city ? 'input-error' : ''}`}
                      placeholder="City"
                      disabled={isLoading}
                    />
                  ) : (
                    <span className="text-gray-900">
                      {user.city || 'Not provided'}
                    </span>
                  )}
                  {errors.city && (
                    <p className="form-error">{errors.city.message}</p>
                  )}
                </div>

                <div>
                  <label className="form-label">State</label>
                  {isEditing ? (
                    <input
                      {...register('state')}
                      className={`input ${errors.state ? 'input-error' : ''}`}
                      placeholder="State"
                      disabled={isLoading}
                    />
                  ) : (
                    <span className="text-gray-900">
                      {user.state || 'Not provided'}
                    </span>
                  )}
                  {errors.state && (
                    <p className="form-error">{errors.state.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Country</label>
                  {isEditing ? (
                    <input
                      {...register('country')}
                      className={`input ${errors.country ? 'input-error' : ''}`}
                      placeholder="Country"
                      disabled={isLoading}
                    />
                  ) : (
                    <span className="text-gray-900">
                      {user.country || 'Not provided'}
                    </span>
                  )}
                  {errors.country && (
                    <p className="form-error">{errors.country.message}</p>
                  )}
                </div>

                <div>
                  <label className="form-label">Postal Code</label>
                  {isEditing ? (
                    <input
                      {...register('postal_code')}
                      className={`input ${errors.postal_code ? 'input-error' : ''}`}
                      placeholder="Postal Code"
                      disabled={isLoading}
                    />
                  ) : (
                    <span className="text-gray-900">
                      {user.postal_code || 'Not provided'}
                    </span>
                  )}
                  {errors.postal_code && (
                    <p className="form-error">{errors.postal_code.message}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Account Status */}
          <div className="mt-8 pt-8 border-t border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Account Status
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-600">Status</span>
                  <span className={`badge ${user.is_active ? 'badge-secondary' : 'badge-gray'}`}>
                    {user.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-600">Verified</span>
                  <span className={`badge ${user.is_verified ? 'badge-secondary' : 'badge-gray'}`}>
                    {user.is_verified ? 'Verified' : 'Not Verified'}
                  </span>
                </div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-600">Role</span>
                  <span className="badge badge-primary">
                    {user.role.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Account Information */}
          <div className="mt-8 pt-8 border-t border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Account Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-600">User ID:</span>
                <span className="ml-2 text-gray-900 font-mono text-xs">
                  {user.user_id}
                </span>
              </div>
              <div>
                <span className="font-medium text-gray-600">Member Since:</span>
                <span className="ml-2 text-gray-900">
                  {new Date(user.created_at).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="font-medium text-gray-600">Last Login:</span>
                <span className="ml-2 text-gray-900">
                  {user.last_login_at
                    ? new Date(user.last_login_at).toLocaleString()
                    : 'Never'}
                </span>
              </div>
              <div>
                <span className="font-medium text-gray-600">Last Updated:</span>
                <span className="ml-2 text-gray-900">
                  {new Date(user.updated_at).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
