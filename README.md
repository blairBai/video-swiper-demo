# Video Swiper Demo

一个使用 Taro + React 实现的竖向滑动视频播放 Demo：支持上下滑动切换、自动播放、播放结束自动切到下一条、循环播放；并做了性能优化与首帧体验优化（海报遮罩、邻居视频预热/缓存等）。

## 特性概览
- 竖向滑动切换：`Swiper` 设置 `vertical` + `circular`，支持循环。
- 自动播放控制：
  - 首次进入自动播放当前视频。
  - 滑动开始暂停当前，滑动结束播放新当前。
  - 播放结束自动切到下一条（循环）。
- 仅渲染当前与相邻项：当前、前一个、后一个视频在渲染树中，其它显示海报占位，降低内存压力。
- 首帧体验优化：海报遮罩叠加在视频上，`onPlay/onTimeUpdate` 触发后淡出，避免黑屏。
- 邻居预热与缓存：对前一个/后一个视频进行短暂静音播放+立即暂停，以渲染首帧并缓存，切换更顺滑。
- 点击交互：隐藏原生控件，点击当前视频区域实现播放/暂停切换。
- 资源清理：离开页面暂停并清理所有 `VideoContext`，滑离当前视频时暂停前一个视频。

## 技术栈
- `Taro 4.x` + `React 18`
- 目标端：H5、小程序（本 Demo 主要在 H5 端验证）

## 目录结构（节选）
```
video-swiper-demo/
├── src/
│   ├── app.ts
│   ├── app.scss
│   ├── index.html
│   └── pages/
│       └── index/
│           ├── index.tsx   // 首页（视频滑动播放逻辑）
│           ├── index.scss  // 全屏样式与遮罩样式
│           └── index.config.ts
├── package.json
├── config/
│   ├── dev.ts
│   ├── index.ts
│   └── prod.ts
└── README.md
```

## 安装与启动
- 安装依赖：
  - 使用 `npm`：`npm install`
  - 或使用 `pnpm`：`pnpm install`
- 开发预览（H5）：
  - `npm run dev:h5`
- 小程序等平台（需本地开发工具配合）：
  - 微信小程序：`npm run dev:weapp`
  - 头条小程序：`npm run dev:tt`
  - 支付宝小程序：`npm run dev:alipay`
  - QQ/京东/百度等详见 `package.json` 的 `dev:*` 脚本
- 生产构建：
  - H5：`npm run build:h5`
  - 微信小程序：`npm run build:weapp`

## 使用说明
- 竖滑切换：上下滑动切换视频，循环播放；当前视频在滑动结束后自动播放。
- 点击控制：点击当前视频区域可播放/暂停；非当前项点击不响应。
- 首帧遮罩：加载前显示海报遮罩，首帧就绪或开始播放后淡出。
- 邻居预热：当前项的前一个/后一个视频会进行静音预热（短暂播放后立即暂停）以缓存首帧，降低切换时的黑屏和卡顿概率。

## 配置视频资源
- 在 `src/pages/index/index.tsx` 顶部的 `videoList` 配置视频与海报：
```ts
const videoList = [
  { id: 'v1', src: '/assets/videos/vertical-1.mp4', poster: '/assets/posters/vertical-1.jpg' },
  { id: 'v2', src: '/assets/videos/vertical-2.mp4', poster: '/assets/posters/vertical-2.jpg' },
  { id: 'v3', src: '/assets/videos/vertical-3.mp4', poster: '/assets/posters/vertical-3.jpg' },
]
```
- 推荐将视频与海报文件下载到本地（例如 `src/assets/videos/` 与 `src/assets/posters/`），避免外链资源的跨域或防盗链问题。
- 海报图建议使用第一帧截图或站点提供的封面图。

## 关键实现点（代码位置）
- 页面与逻辑：`src/pages/index/index.tsx`
  - 播放控制：`playIndex`、`pauseIndex`、`onChange`、`onAnimationFinish`、`onEnded`
  - 邻居预热：`warmUpIndex(prevIndex/nextIndex)`（短暂静音播放后立即暂停）
  - 首帧遮罩：`readyMap` + `overlay`，在 `onPlay`/`onTimeUpdate` 触发后淡出遮罩
  - 点击播放/暂停：容器 `onClick={() => handleToggle(idx)}`
  - 虚拟化渲染：`shouldRenderVideo` 仅渲染当前与相邻项
- 样式：`src/pages/index/index.scss`
  - 全屏铺满：`.page`、`.video-swiper`、`.slide`、`.video` 均使用 `100vw/100vh`
  - 遮罩层：`.overlay` + `.overlay--hidden` 通过 `opacity` 过渡淡出

## 性能与兼容建议
- 自动播放策略：
  - 在 H5 端，静音更容易自动播放成功，因此邻居预热时为非当前视频设置 `muted={true}`。
  - 小程序端自动播放策略可能不同，若遇到限制，可在用户首次点击后再开启邻居预热。
- 资源尺寸与码率：避免过大的分辨率与码率，以保障中低端设备的解码与渲染性能。
- 列表规模：保留虚拟化（仅当前与相邻）逻辑，避免一次性渲染大量视频组件。
- 外链视频：可能存在 CORS 或防盗链；建议尽量使用本地或可信 CDN，并开启跨域。

## 常见问题
- 为什么滑动时视频会暂停？
  - 为避免滑动过程中的解码与渲染增加卡顿，滑动开始时暂停，滑动结束时再启动播放。
- 为什么有时首帧仍有空白？
  - 外链视频或部分端策略导致首帧渲染时机差异；启用邻居静音预热能显著改善，但并非 100% 保证。建议使用本地资源并控制文件大小。

## 测试
- 运行单元测试：`npm test`

## 许可证
- 本 Demo 仅用于演示。如果你要在生产环境使用素材，请遵守素材站点的许可协议（例如 Mixkit/Pixabay/Pexels 等）。