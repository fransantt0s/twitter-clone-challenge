import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { db, loginAs, makeTweet, sampleTweetImage, seedTweets } from '../../test/fixtures'
import { api } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const photo = () => new File(['png-bytes'], 'beach.png', { type: 'image/png' })

async function openHome() {
  loginAs()
  const utils = renderApp('/')
  const textbox = await screen.findByRole('combobox', { name: "What's happening?" })
  return { ...utils, textbox, post: () => screen.getByRole('button', { name: 'Post' }) }
}

describe('attaching an image in the composer', () => {
  it('previews the selected image and allows removing it', async () => {
    const { user, post } = await openHome()

    await user.upload(screen.getByLabelText('Add image'), photo())

    expect(screen.getByRole('img', { name: 'Selected image' })).toHaveAttribute(
      'src',
      'blob:mock/beach.png',
    )
    expect(post()).toBeEnabled() // an image alone is a valid tweet

    await user.click(screen.getByRole('button', { name: 'Remove image' }))

    expect(screen.queryByRole('img', { name: 'Selected image' })).not.toBeInTheDocument()
    expect(post()).toBeDisabled()
  })

  it('posts an image-only tweet that appears at the top with its image', async () => {
    seedTweets(2)
    const { user, post } = await openHome()
    await screen.findByText('Tweet number 1')

    await user.upload(screen.getByLabelText('Add image'), photo())
    await user.click(post())

    const [first] = await screen.findAllByRole('article')
    expect(within(first).getByRole('img', { name: 'Image attached by @demo' })).toHaveAttribute(
      'src',
      sampleTweetImage.url,
    )
    expect(screen.queryByRole('img', { name: 'Selected image' })).not.toBeInTheDocument()
  })

  it('only offers JPEG, PNG and WebP in the file picker', async () => {
    await openHome()

    expect(screen.getByLabelText('Add image')).toHaveAttribute(
      'accept',
      'image/jpeg,image/png,image/webp',
    )
  })

  it('shows the server error for a rejected image and keeps it attached', async () => {
    server.use(
      http.post(api('/tweets/'), () =>
        HttpResponse.json({ image: ['Images must be 5 MB or smaller.'] }, { status: 400 }),
      ),
    )
    const { user, post } = await openHome()

    await user.upload(screen.getByLabelText('Add image'), photo())
    await user.click(post())

    expect(await screen.findByRole('alert')).toHaveTextContent('Images must be 5 MB or smaller.')
    expect(screen.getByRole('img', { name: 'Selected image' })).toBeInTheDocument()
  })
})

describe('images in tweet cards', () => {
  it('reserves the image dimensions and opens it full size', async () => {
    loginAs()
    db.tweets.push(makeTweet({ text: 'Look at this', image: sampleTweetImage }))
    const { user } = renderApp('/')

    const card = within((await screen.findByText('Look at this')).closest('article')!)
    const image = card.getByRole('img', { name: 'Image attached by @ana' })
    expect(image).toHaveAttribute('width', '1200')
    expect(image).toHaveAttribute('height', '800')

    await user.click(card.getByRole('button', { name: 'View image' }))
    const dialog = screen.getByRole('dialog', { name: 'Image' })
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', sampleTweetImage.url)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders no image area for text-only tweets', async () => {
    loginAs()
    seedTweets(1)
    renderApp('/')

    const card = within((await screen.findByText('Tweet number 1')).closest('article')!)
    expect(card.queryByRole('button', { name: 'View image' })).not.toBeInTheDocument()
  })
})
