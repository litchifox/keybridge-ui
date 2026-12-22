import { HttpError } from '@keybridge/auth-client'
import { Alert, Form, Input, Modal } from 'antd'
import { useCreatePolicy } from '../api/policy-api'
import type { CreatePolicyRequest } from '../types'

export function CreatePolicyModal({
  apiBase,
  open,
  onClose,
}: {
  apiBase: string
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<CreatePolicyRequest>()
  const createPolicy = useCreatePolicy(apiBase)

  async function handleOk() {
    const values = await form.validateFields()
    try {
      await createPolicy.mutateAsync(values)
      form.resetFields()
      onClose()
    } catch (error: unknown) {
      if (error instanceof HttpError && error.fieldErrors.length > 0) {
        form.setFields(
          error.fieldErrors.map((item) => ({
            name: item.field as keyof CreatePolicyRequest,
            errors: [item.message],
          })),
        )
      }
    }
  }

  return (
    <Modal
      title="新增策略"
      open={open}
      onOk={() => void handleOk()}
      onCancel={() => {
        createPolicy.reset()
        onClose()
      }}
      confirmLoading={createPolicy.isPending}
      destroyOnHidden
    >
      {createPolicy.isError &&
        !(
          createPolicy.error instanceof HttpError &&
          createPolicy.error.fieldErrors.length > 0
        ) && (
          <Alert
            type="error"
            showIcon
            title={createPolicy.error.message}
            style={{ marginBottom: 16 }}
          />
        )}
      <Form form={form} layout="vertical">
        <Form.Item
          name="code"
          label="策略编码"
          rules={[{ required: true, message: '请输入策略编码' }]}
          extra="示例：POL-VIP-500M（输入已存在编码可验证后端字段错误回填）"
        >
          <Input placeholder="POL-VIP-500M" />
        </Form.Item>
        <Form.Item
          name="name"
          label="策略名称"
          rules={[{ required: true, message: '请输入策略名称' }]}
        >
          <Input placeholder="例如：VIP 500M 加速策略" />
        </Form.Item>
        <Form.Item
          name="rateLimitMbps"
          label="限速上限 (Mbps)"
          rules={[{ required: true, message: '请输入正整数限速值' }]}
        >
          <Input placeholder="500" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
