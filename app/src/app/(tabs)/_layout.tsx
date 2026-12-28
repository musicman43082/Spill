import { Tabs } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { C } from '../../ui';

const TABS = [
  ['index', 'Tonight', 'M5 11h14l-1.5 9h-11zM3 11h18M8 7V4M12 7V3M16 7V4'],
  ['spill', 'Spill it', 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z'],
  ['made', 'I made this', 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4'],
  ['you', 'You', 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-5 4-7 8-7s8 2 8 7z'],
];

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.red,
        tabBarInactiveTintColor: C.ink,
        tabBarLabelStyle: { fontFamily: 'FigtreeBold', fontSize: 12 },
        tabBarStyle: { backgroundColor: C.white, borderTopColor: C.ink, borderTopWidth: 2 },
        sceneStyle: { backgroundColor: C.white },
      }}>
      {TABS.map(([name, title, d]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <Svg width={26} height={26} viewBox="0 0 24 24">
                <Path
                  d={d}
                  fill={focused ? C.mustard : 'none'}
                  stroke={color}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
