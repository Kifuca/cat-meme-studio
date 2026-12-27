import { ProjectData } from '../types/project';
import { MEME_TEMPLATES } from './templates';

/**
 * 默认示例项目：直接复用 deadline-night 模板，避免维护两份数据。
 */
export function createDemoProject(): ProjectData {
  return MEME_TEMPLATES[0].createProject();
}
