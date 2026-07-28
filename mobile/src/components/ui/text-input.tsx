import { TextInput as RNTextInput, type TextInputProps } from 'react-native'

export function TextInput(props: TextInputProps) {
  return (
    <RNTextInput
      className="h-12 w-full rounded border border-input bg-background px-3 text-base text-foreground"
      placeholderTextColor="hsl(215, 16%, 47%)"
      {...props}
    />
  )
}
