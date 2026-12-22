import type { Meta, StoryObj } from '@storybook/react-vite'
import { Formik, Form } from 'formik'
import { expect, userEvent, within } from 'storybook/test'

import { FormikPhoneField, FormikTextArea, FormikTextField } from './formik-fields'

/**
 * Kit fields bound to a Formik form by `name`. Use these in Formik forms instead of wiring `value`,
 * `onChange` and the error by hand.
 */
const meta = {
  title: 'Forms/Formik Fields',
  component: FormikTextField,
  args: { name: 'email', label: 'Email' },
  render: (args) => (
    <Formik
      initialValues={{ email: '', phone: '9800000210', dial: '91' }}
      validate={() => ({ email: 'Enter an email or a phone number' })}
      onSubmit={() => {}}
    >
      <Form className="flex w-80 flex-col gap-4">
        <FormikTextField {...args} />
        <FormikPhoneField name="phone" extensionName="dial" label="Phone Number" />
      </Form>
    </Formik>
  ),
} satisfies Meta<typeof FormikTextField>

export default meta
type Story = StoryObj<typeof meta>

/** The error waits until the field has been visited. */
export const ErrorAfterVisit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const email = canvas.getByLabelText('Email')
    await expect(canvas.queryByText('Enter an email or a phone number')).toBeNull()
    await userEvent.click(email)
    await userEvent.tab()
    await expect(await canvas.findByText('Enter an email or a phone number')).toBeVisible()
  },
}

/** Several lines keep their breaks. */
export const TextArea: Story = {
  render: () => (
    <Formik initialValues={{ notes: '' }} onSubmit={() => {}}>
      <Form className="w-80">
        <FormikTextArea name="notes" label="Description" />
      </Form>
    </Formik>
  ),
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByLabelText('Description')
    await userEvent.type(box, 'First line{Enter}Second line')
    await expect(box).toHaveValue('First line\nSecond line')
  },
}
