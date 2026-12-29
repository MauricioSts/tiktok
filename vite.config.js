import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// O build gera um único HTML, que abre com dois cliques e não precisa de servidor.
export default defineConfig({ plugins: [react(), viteSingleFile()] });
