import React from 'react';
import { NavLink } from 'react-router-dom';
import { User, Home, Settings } from 'lucide-react';

export const Sidebar = () => {
  const navItems = [
    {
      name: 'Profile',
      path: '/app/profile',
      icon: User,
    },
    {
      name: 'Home',
      path: '/app',
      icon: Home,
    },
    {
      name: 'Settings',
      path: '/app/settings',
      icon: Settings,
    },
  ];

  return (
    <div className="w-64 bg-white shadow-sm border-r border-gray-200 min-h-screen">
      <div className="p-4">
        <nav className="space-y-2">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-red-50 text-red-600'
                    : 'text-gray-700 hover:bg-gray-50'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
};
