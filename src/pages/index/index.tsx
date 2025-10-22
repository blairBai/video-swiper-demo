import { useEffect, useMemo, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Swiper, SwiperItem, Video } from '@tarojs/components'
import './index.scss'

// 示例视频列表：可替换为你的数据源
const videoList = [
  {
    id: 'v1',
    src: 'https://www.w3schools.com/html/mov_bbb.mp4',
    poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+1'
  },
  {
    id: 'v2',
    src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+2'
  },
  // {
  //   id: 'v3',
  //   src: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
  //   poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+3'
  // },
  // {
  //   id: 'v4',
  //   src: 'http://vjs.zencdn.net/v/oceans.mp4',
  //   poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+4'
  // },
  {
    id: 'v5',
    src: 'https://sf1-cdn-tos.huoshanstatic.com/obj/media-fe/xgplayer_doc_video/mp4/xgplayer-demo-360p.mp4',
    poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+5'
  },
  {
    id: 'v6',
    src: 'https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209105011F0zPoYzHry.mp4',
    poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+6'
  },
  {
    id: 'v7',
    src: 'https://www.w3schools.com/html/movie.mp4',
    poster: 'https://dummyimage.com/750x1334/000/fff&text=Video+7'
  }
]

function wrapIndex(i: number, len: number) {
  if (len <= 0) return 0
  return (i % len + len) % len
}

export default function Index() {
  const [current, setCurrent] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [readyMap, setReadyMap] = useState<Record<number, boolean>>({})
  const [playingMap, setPlayingMap] = useState<Record<number, boolean>>({})

  // 保存已创建的 VideoContext
  const contextsRef = useRef<Record<number, ReturnType<typeof Taro.createVideoContext>>>({})

  const prevIndex = useMemo(() => wrapIndex(current - 1, videoList.length), [current])
  const nextIndex = useMemo(() => wrapIndex(current + 1, videoList.length), [current])

  const ensureContext = (idx: number) => {
    const id = `video-${idx}`
    if (!contextsRef.current[idx]) {
      try {
        contextsRef.current[idx] = Taro.createVideoContext(id)
      } catch (e) {
        // ignore
      }
    }
    return contextsRef.current[idx]
  }

  const pauseIndex = (idx: number) => {
    const ctx = ensureContext(idx)
    if (ctx && typeof ctx.pause === 'function') {
      try { ctx.pause() } catch {}
      setPlayingMap(prev => ({ ...prev, [idx]: false }))
    }
  }

  const playIndex = (idx: number) => {
    const ctx = ensureContext(idx)
    if (ctx && typeof ctx.play === 'function') {
      try { ctx.play() } catch {}
      setPlayingMap(prev => ({ ...prev, [idx]: true }))
    }
  }

  // 邻居视频静音预热：尝试短暂播放后立刻暂停，以渲染首帧与缓存数据
  const warmUpIndex = (idx: number) => {
    if (idx === current) return
    const ctx = ensureContext(idx)
    if (!ctx) return
    try {
      ctx.play()
      setTimeout(() => {
        try {
          ctx.pause()
          setPlayingMap(prev => ({ ...prev, [idx]: false }))
          setReadyMap(prev => prev[idx] ? prev : { ...prev, [idx]: true })
        } catch {}
      }, 150)
    } catch {}
  }

  // 初次进入页面自动播放当前，并预热下一个
  useEffect(() => {
    const timer = setTimeout(() => {
      playIndex(current)
      warmUpIndex(nextIndex)
    }, 100)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 页面卸载时，暂停并清理所有上下文
  useEffect(() => {
    return () => {
      Object.keys(contextsRef.current).forEach(k => {
        const ctx = contextsRef.current[Number(k)]
        try { ctx?.pause?.() } catch {}
      })
      contextsRef.current = {}
    }
  }, [])

  // 根据滑动状态控制播放
  const handleChange = (e) => {
    const newIndex = e.detail?.current ?? 0
    // 滑动开始：先暂停当前视频
    pauseIndex(current)
    setIsAnimating(true)
    setCurrent(newIndex)
  }

  const handleAnimationFinish = () => {
    setIsAnimating(false)
    // 滑动结束：播放当前视频
    playIndex(current)
    // 保证邻居在树中，并执行预热（缓存前一个、预加载后一个）
    ensureContext(prevIndex)
    ensureContext(nextIndex)
    warmUpIndex(prevIndex)
    warmUpIndex(nextIndex)
  }

  // 视频播放完自动切到下一个（循环）
  const handleEnded = () => {
    const target = wrapIndex(current + 1, videoList.length)
    pauseIndex(current)
    setCurrent(target)
  }

  // 首帧就绪：播放或时间更新时隐藏遮罩
  const markReady = (idx: number) => {
    setReadyMap(prev => prev[idx] ? prev : { ...prev, [idx]: true })
  }
  const handleTimeUpdate = (_e: any, idx: number) => {
    if (!readyMap[idx]) markReady(idx)
  }
  const handlePlay = (idx: number) => {
    // 某些端 onPlay 足够代表首帧已渲染
    if (!readyMap[idx]) markReady(idx)
    setPlayingMap(prev => ({ ...prev, [idx]: true }))
  }

  // 点击当前滑块：播放/暂停切换（保持原有自动播放逻辑不变）
  const handleToggle = (idx: number) => {
    if (idx !== current) return
    if (isAnimating) return
    const isPlaying = !!playingMap[idx]
    if (isPlaying) {
      pauseIndex(idx)
    } else {
      playIndex(idx)
    }
  }

  // 只渲染当前与相邻项，其它渲染为占位
  const shouldRenderVideo = (idx: number) => {
    return idx === current || idx === prevIndex || idx === nextIndex
  }

  return (
    <View className='page'>
      <Swiper
        className='video-swiper'
        vertical
        circular
        current={current}
        onChange={handleChange}
        onAnimationFinish={handleAnimationFinish}
      >
        {videoList.map((item, idx) => (
          <SwiperItem key={item.id}>
            {shouldRenderVideo(idx) ? (
              <View className='slide' onClick={() => handleToggle(idx)}>
                {/* 加载前遮罩：使用海报图，首帧就绪后淡出 */}
                <View
                  className={`overlay ${readyMap[idx] ? 'overlay--hidden' : ''}`}
                  style={{ backgroundImage: `url(${item.poster})` }}
                />
                <Video
                  id={`video-${idx}`}
                  className='video'
                  src={item.src}
                  poster={item.poster}
                  controls={false}
                  autoplay={false}
                  loop={false}
                  muted={idx !== current}
                  initialTime={0}
                  objectFit='cover'
                  onEnded={handleEnded}
                  onPlay={() => handlePlay(idx)}
                  onPause={() => { setPlayingMap(prev => ({ ...prev, [idx]: false })) }}
                  onTimeUpdate={(e) => handleTimeUpdate(e, idx)}
                />
              </View>
            ) : (
              // 非相邻项仅渲染占位，展示 poster，避免黑屏，同时不创建 VideoContext
              <View className='slide placeholder'>
                <View className='poster' style={{ backgroundImage: `url(${item.poster})` }} />
              </View>
            )}
          </SwiperItem>
        ))}
      </Swiper>
    </View>
  )
}
