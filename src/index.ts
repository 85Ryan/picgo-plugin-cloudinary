import { PicGo } from 'picgo'
import { v2 as cloudinary } from 'cloudinary'
import crypto from 'crypto'

interface cloudinaryConfig{
  cloud_name: string
  api_key: string
  api_secret: string
  uploadPath: string
}

function generateRandomString(length: number): string {
  return crypto.randomBytes(Math.ceil(length / 2))
    .toString('hex')
    .slice(0, length);
}

const handle = async (ctx: PicGo) => {
  let userConfig: cloudinaryConfig = ctx.getConfig("picBed.Cloudinary")
  if (!userConfig) {
    throw new Error("Cloudinary in Picgo config not exist!")
  }

  if (userConfig.uploadPath) {
    userConfig.uploadPath = userConfig.uploadPath.replace(/\/?$/, '')
  }

  for (let item of ctx.output) {
    const imgBase64 = item.buffer.toString('base64')
    const extName = item.extname.split('.')[1]
    const imgDataUrl = `data:image/${extName};base64,${imgBase64}`
    // 1. 处理文件路径
    const originalFileName = item.fileName.replace(item.extname, '')
    // 2. 生成10位随机字符串
    const randomSuffix = generateRandomString(10)
    // 3. 拼接成最终的 public_id
    const publicId = `${originalFileName}_${randomSuffix}`

    cloudinary.config({ 
      cloud_name: userConfig.cloud_name, 
      api_key: userConfig.api_key, 
      api_secret: userConfig.api_secret,
      secure: true
    });
        
    const options = {
      'public_id' : publicId,
      'unique_filename': false, // 我们自己保证了唯一性，所以设为 false
      'use_filename': false, // 不使用原始文件名
    }
    
    try {
      const result = await new Promise<any>((resolve, reject) => {
        cloudinary.uploader.upload(imgDataUrl, options, (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        });
      });
      
      item.url = result['secure_url']
      item.imgUrl = result['secure_url']

    } catch (error) {
      ctx.log.error('Cloudinary upload failed!')
      throw error;
    }
  }
  return ctx; 
}

const config = (ctx: PicGo) => {
  const defaultConfig: cloudinaryConfig = {
    cloud_name: '',
    api_key: '',
    api_secret: '',
    uploadPath: '/'
  }
  let userConfig = ctx.getConfig<cloudinaryConfig>('picBed.rclone')
  userConfig = { ...defaultConfig, ...(userConfig || {}) }
  return [
    {
      name: 'cloud_name',
      type: 'input',
      default: userConfig.cloud_name,
      required: true,
      message: '面板显示的cloud_name',
      alias: 'cloud_name'
    },
    {
      name: 'api_key',
      type: 'input',
      default: userConfig.api_key,
      required: true,
      message: 'api_key',
      alias: 'api_key'
    },
    {
      name: 'api_secret',
      type: 'input',
      default: userConfig.api_secret,
      required: true,
      message: 'api_secret',
      alias: 'api_secret'
    },
    {
      name: 'uploadPath',
      type: 'input',
      default: userConfig.uploadPath,
      required: true,
      message: '文件夹配置',
      alias: 'folder'
    }
  ]
}


module.exports = (ctx: PicGo) => {
  const register = () => {
    ctx.helper.uploader.register('Cloudinary', {
      config,
      handle,
      name: "Cloudinary"
    })
  }
  
  return {
    register,
    uploader: 'Cloudinary' 
  }
}
