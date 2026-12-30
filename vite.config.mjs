import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
 plugins:[react()],
 build:{outDir:'build',sourcemap:false},
 test:{environment:'jsdom',globals:true,env:{VITE_ENABLE_MAPS_PREVIEW:'false',VITE_ENABLE_LIVE_RIDES:'false'},setupFiles:['./src/setupTests.js']},
});
