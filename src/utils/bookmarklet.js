/**
 * 把 zfGrab 函数序列化成可拖拽的书签链接
 *
 * 为什么要 toString()：书签里只能放一段 javascript: 代码，
 * 没法 import 模块，所以直接把函数源码拼进去，保证"书签里跑的"和"仓库里写的"是同一份代码。
 */
import { zfGrab } from './zfGrab.js'

/** 书签里真正执行的代码 */
export const ZF_BOOKMARKLET_CODE = `(function(){(${zfGrab.toString()})()})()`

/** 可直接拖到书签栏的链接 */
export const ZF_BOOKMARKLET_HREF = `javascript:${encodeURIComponent(ZF_BOOKMARKLET_CODE)}`
