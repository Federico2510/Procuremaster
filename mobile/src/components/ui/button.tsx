import { Pressable, Text, type PressableProps } from 'react-native'

type ButtonProps = PressableProps & {
  children: string
  loading?: boolean
  className?: string
}

export function Button({ children, loading, disabled, className = '', ...props }: ButtonProps) {
  const isDisabled = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      className={`h-12 w-full items-center justify-center rounded bg-primary ${isDisabled ? 'opacity-50' : ''} ${className}`}
      {...props}
    >
      <Text className="text-base font-medium text-primary-foreground">
        {loading ? 'Please wait…' : children}
      </Text>
    </Pressable>
  )
}
